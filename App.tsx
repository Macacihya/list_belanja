import React, { useState, useEffect, useRef } from 'react';
import { subscribeToItems, addItemToFirebase, toggleItemStatus, deleteItemFromFirebase, addMultipleItems, updateItemPrice } from './services/firebaseService';
import { parseShoppingListImage } from './services/geminiService';
import { ShoppingItem, CATEGORIES, LoadingState, ParsedItem } from './types';
import { EmptyState } from './components/EmptyState';
import { LoadingOverlay } from './components/LoadingOverlay';
import { ScanResultModal } from './components/ScanResultModal';

// Helper Icons
const PlusIcon = () => <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>;
const TrashIcon = () => <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>;
const CheckIcon = () => <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>;
const SparklesIcon = () => <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" /></svg>;
const MoneyIcon = () => <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;

export default function App() {
  const [items, setItems] = useState<ShoppingItem[]>([]);
  const [loadingState, setLoadingState] = useState<LoadingState>('idle');
  const [loadingMsg, setLoadingMsg] = useState('');
  
  // Budget State
  const [budget, setBudget] = useState<number>(() => {
    const saved = localStorage.getItem('shoppingBudget');
    return saved ? parseInt(saved, 10) : 0;
  });
  const [isEditingBudget, setIsEditingBudget] = useState(false);
  const budgetInputRef = useRef<HTMLInputElement>(null);

  // Input State
  const [newItemName, setNewItemName] = useState('');
  const [newItemPrice, setNewItemPrice] = useState('');
  const [newItemCategory, setNewItemCategory] = useState(CATEGORIES[7]); // Default 'Lainnya'
  const [showInput, setShowInput] = useState(false);

  // AI Review State
  const [scannedItems, setScannedItems] = useState<ParsedItem[]>([]);
  const [showReviewModal, setShowReviewModal] = useState(false);
  
  // Camera Input Ref
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const unsubscribe = subscribeToItems((fetchedItems) => {
      setItems(fetchedItems);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    localStorage.setItem('shoppingBudget', budget.toString());
  }, [budget]);

  useEffect(() => {
    if (isEditingBudget && budgetInputRef.current) {
      budgetInputRef.current.focus();
    }
  }, [isEditingBudget]);

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemName.trim()) return;

    setLoadingState('saving');
    try {
      await addItemToFirebase(newItemName, newItemCategory, Number(newItemPrice) || 0);
      setNewItemName('');
      setNewItemPrice('');
      setShowInput(false);
    } catch (error) {
      alert("Gagal menyimpan data.");
    } finally {
      setLoadingState('idle');
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoadingState('scanning');
    setLoadingMsg('AI sedang membaca catatan...');

    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64String = reader.result as string;
      try {
        const parsedItems: ParsedItem[] = await parseShoppingListImage(base64String);
        
        if (parsedItems.length === 0) {
          alert("Tidak ada barang yang terbaca oleh AI. Coba foto lebih jelas.");
        } else {
          setScannedItems(parsedItems);
          setShowReviewModal(true);
        }

      } catch (error) {
        console.error(error);
        alert("Gagal memproses gambar. Pastikan API Key valid.");
      } finally {
        setLoadingState('idle');
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveScannedItems = async (finalItems: ParsedItem[]) => {
    setLoadingState('saving');
    setLoadingMsg('Menyimpan daftar belanja...');
    try {
        await addMultipleItems(finalItems.map(p => ({
          name: p.item,
          category: p.category,
          price: p.price
        })));
        setShowReviewModal(false);
        setScannedItems([]);
    } catch (error) {
        console.error("Save error", error);
        alert("Gagal menyimpan daftar.");
    } finally {
        setLoadingState('idle');
    }
  };

  const handlePriceUpdate = async (id: string, newPrice: string) => {
    const price = parseInt(newPrice.replace(/[^0-9]/g, ''), 10);
    if (!isNaN(price)) {
      await updateItemPrice(id, price);
    }
  };

  // Calculations
  const totalItems = items.length;
  const checkedItems = items.filter(i => i.isChecked).length;
  const progress = totalItems === 0 ? 0 : (checkedItems / totalItems) * 100;
  
  const totalCost = items.reduce((sum, item) => sum + (item.price || 0), 0);
  const remainingBudget = budget - totalCost;

  // Group items by category
  const groupedItems = items.reduce((acc, item) => {
    const cat = item.category || 'Lainnya';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(item);
    return acc;
  }, {} as Record<string, ShoppingItem[]>);

  const formatRupiah = (num: number) => {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(num);
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col md:max-w-md md:mx-auto shadow-2xl overflow-hidden relative">
      
      {/* Header */}
      <header className="bg-primary pt-10 pb-20 px-6 rounded-b-[2.5rem] shadow-lg relative z-10 transition-all duration-300">
        <div className="flex justify-between items-start mb-6">
          <div>
            <h1 className="text-2xl font-bold text-white">BelanjaPintar</h1>
            <p className="text-emerald-100 text-xs mt-1">
              {new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })}
            </p>
          </div>
          <div className="bg-white/20 p-2 rounded-full backdrop-blur-sm">
             <div className="text-white text-xs font-bold px-2">
               {checkedItems}/{totalItems} Item
             </div>
          </div>
        </div>

        {/* Financial Summary Card */}
        <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 text-white border border-white/20 mb-4">
            <div className="flex justify-between items-center mb-2">
                <span className="text-emerald-100 text-xs font-medium">Anggaran Hari Ini</span>
                <button 
                  onClick={() => setIsEditingBudget(true)} 
                  className="text-xs text-emerald-200 hover:text-white underline"
                >
                  {isEditingBudget ? 'Simpan' : 'Ubah'}
                </button>
            </div>
            
            {isEditingBudget ? (
                <div className="flex items-center gap-2 mb-2">
                   <span className="text-sm">Rp</span>
                   <input 
                      ref={budgetInputRef}
                      type="number" 
                      value={budget || ''} 
                      onChange={(e) => setBudget(Number(e.target.value))}
                      onBlur={() => setIsEditingBudget(false)}
                      className="bg-transparent border-b border-emerald-300 w-full text-2xl font-bold focus:outline-none"
                      placeholder="0"
                   />
                </div>
            ) : (
                <div className="text-2xl font-bold mb-2 cursor-pointer" onClick={() => setIsEditingBudget(true)}>
                    {formatRupiah(budget)}
                </div>
            )}

            <div className="flex justify-between items-end border-t border-white/20 pt-2 mt-2">
                <div>
                    <span className="text-emerald-100 text-xs block">Total Belanja</span>
                    <span className="font-semibold text-sm">{formatRupiah(totalCost)}</span>
                </div>
                <div className="text-right">
                    <span className="text-emerald-100 text-xs block">Sisa</span>
                    <span className={`font-semibold text-sm ${remainingBudget < 0 ? 'text-red-300' : 'text-emerald-50'}`}>
                        {formatRupiah(remainingBudget)}
                    </span>
                </div>
            </div>
        </div>

        {/* Progress Bar */}
        <div className="bg-emerald-900/30 rounded-full h-1.5 w-full overflow-hidden">
          <div 
            className="bg-white h-full transition-all duration-500 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-4 -mt-10 pb-28 relative z-20 overflow-y-auto">
        
        {/* Add Manual Form (Collapsible) */}
        {showInput && (
          <div className="bg-white p-4 rounded-xl shadow-lg mb-6 animate-fade-in-down border border-green-50">
            <form onSubmit={handleManualSubmit}>
              <div className="flex gap-2 mb-3">
                 <div className="flex-1">
                    <label className="text-xs text-gray-400 font-medium ml-1">Nama Barang</label>
                    <input
                        type="text"
                        placeholder="Contoh: Telur Ayam"
                        className="w-full border-b border-gray-200 py-1 px-1 text-base outline-none focus:border-primary transition-colors bg-transparent"
                        value={newItemName}
                        onChange={(e) => setNewItemName(e.target.value)}
                        autoFocus
                    />
                 </div>
                 <div className="w-24">
                    <label className="text-xs text-gray-400 font-medium ml-1">Harga (Rp)</label>
                    <input
                        type="number"
                        placeholder="0"
                        className="w-full border-b border-gray-200 py-1 px-1 text-base outline-none focus:border-primary transition-colors bg-transparent text-right"
                        value={newItemPrice}
                        onChange={(e) => setNewItemPrice(e.target.value)}
                    />
                 </div>
              </div>
              
              <div className="flex gap-2 mt-2 overflow-x-auto pb-2 scrollbar-hide">
                {CATEGORIES.map(cat => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setNewItemCategory(cat)}
                    className={`whitespace-nowrap px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                      newItemCategory === cat 
                        ? 'bg-primary text-white' 
                        : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <div className="flex justify-end gap-2 mt-4">
                <button 
                  type="button" 
                  onClick={() => setShowInput(false)}
                  className="px-4 py-2 text-gray-400 text-sm hover:text-gray-600"
                >
                  Batal
                </button>
                <button 
                  type="submit" 
                  disabled={!newItemName}
                  className="bg-primary text-white px-6 py-2 rounded-lg text-sm font-semibold shadow-md disabled:opacity-50"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Shopping List */}
        {items.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="space-y-5">
            {Object.entries(groupedItems).map(([category, categoryItems]: [string, ShoppingItem[]]) => (
              <div key={category} className="bg-white rounded-2xl shadow-sm overflow-hidden border border-gray-100">
                <div className="bg-gray-50/50 px-4 py-2 border-b border-gray-100 flex justify-between items-center">
                  <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wide">{category}</h3>
                  <span className="text-[10px] text-gray-400 font-medium">
                    Total: {formatRupiah(categoryItems.reduce((acc, curr) => acc + (curr.price || 0), 0))}
                  </span>
                </div>
                <ul className="divide-y divide-gray-50">
                  {categoryItems.map((item) => (
                    <li 
                      key={item.id} 
                      className={`flex items-center p-3 transition-all duration-300 ${
                        item.isChecked ? 'bg-gray-50' : 'bg-white'
                      }`}
                    >
                      <button
                        onClick={() => toggleItemStatus(item.id, item.isChecked)}
                        className={`flex-shrink-0 h-5 w-5 rounded-full border flex items-center justify-center transition-colors mr-3 ${
                          item.isChecked 
                            ? 'bg-primary border-primary' 
                            : 'border-gray-300 hover:border-primary'
                        }`}
                      >
                        {item.isChecked && <span className="text-white"><CheckIcon /></span>}
                      </button>
                      
                      <div className="flex-1 min-w-0 mr-2">
                          <div className={`text-sm truncate ${
                            item.isChecked ? 'text-gray-400 line-through decoration-gray-300' : 'text-gray-800 font-medium'
                          }`}>
                            {item.name}
                          </div>
                          {/* Inline Price Edit */}
                          <div className="flex items-center mt-0.5">
                            <span className="text-[10px] text-gray-400 mr-1">Rp</span>
                            <input 
                                type="number"
                                className={`text-xs bg-transparent outline-none w-20 p-0 m-0 ${item.isChecked ? 'text-gray-300' : 'text-primary font-medium'}`}
                                defaultValue={item.price || ''}
                                placeholder="0"
                                onBlur={(e) => handlePriceUpdate(item.id, e.target.value)}
                                disabled={item.isChecked}
                            />
                          </div>
                      </div>

                      <button 
                        onClick={() => deleteItemFromFirebase(item.id)}
                        className="text-gray-300 hover:text-red-500 p-2 transition-colors"
                      >
                        <TrashIcon />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Floating Action Bar */}
      <div className="fixed bottom-6 left-0 right-0 flex justify-center items-end pointer-events-none md:max-w-md md:mx-auto z-30">
        <div className="flex gap-4 pointer-events-auto bg-white/95 backdrop-blur-md p-2 rounded-full shadow-2xl border border-gray-100 mb-2">
          
          {/* Add Manual Button */}
          <button
            onClick={() => setShowInput(true)}
            className="h-14 w-14 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-full flex flex-col items-center justify-center transition-transform hover:scale-105 active:scale-95 group"
          >
            <PlusIcon />
            <span className="text-[10px] font-medium mt-0.5">Tulis</span>
          </button>

          {/* AI Scan Button */}
          <button
            onClick={() => fileInputRef.current?.click()}
            className="h-16 w-16 bg-gradient-to-tr from-primary to-emerald-400 text-white rounded-full flex flex-col items-center justify-center shadow-lg shadow-emerald-200 transition-transform hover:scale-105 active:scale-95 -mt-6 border-4 border-white"
          >
            <span className="animate-pulse"><SparklesIcon /></span>
            <span className="text-[10px] font-bold mt-0.5">Scan AI</span>
          </button>

          {/* Budget Quick Access (Optional/Alternative to Header) - let's make it scroll to top or simple icon */}
          <button
             onClick={() => {
                 document.querySelector('header')?.scrollIntoView({ behavior: 'smooth' });
                 setIsEditingBudget(true);
             }}
            className="h-14 w-14 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-full flex flex-col items-center justify-center transition-transform hover:scale-105 active:scale-95 group"
          >
            <MoneyIcon />
            <span className="text-[10px] font-medium mt-0.5">Budget</span>
          </button>

          {/* Hidden File Input for Camera */}
          <input
            type="file"
            accept="image/*"
            capture="environment"
            ref={fileInputRef}
            className="hidden"
            onChange={handleImageUpload}
          />
          
        </div>
      </div>

      {loadingState !== 'idle' && <LoadingOverlay message={loadingMsg || 'Memproses...'} />}
      
      {showReviewModal && (
        <ScanResultModal 
            items={scannedItems} 
            onSave={handleSaveScannedItems}
            onCancel={() => {
                setShowReviewModal(false);
                setScannedItems([]);
            }}
        />
      )}

    </div>
  );
}