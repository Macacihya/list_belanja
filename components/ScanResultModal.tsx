import React, { useState } from 'react';
import { ParsedItem, CATEGORIES } from '../types';

interface Props {
  items: ParsedItem[];
  onSave: (items: ParsedItem[]) => void;
  onCancel: () => void;
}

export const ScanResultModal: React.FC<Props> = ({ items, onSave, onCancel }) => {
  const [editedItems, setEditedItems] = useState<ParsedItem[]>(items);

  const handleChange = (index: number, field: keyof ParsedItem, value: string | number) => {
    const newItems = [...editedItems];
    // @ts-ignore - dynamic assignment
    newItems[index] = { ...newItems[index], [field]: value };
    setEditedItems(newItems);
  };

  const handleDelete = (index: number) => {
    const newItems = editedItems.filter((_, i) => i !== index);
    setEditedItems(newItems);
  };

  const handleAddItem = () => {
    setEditedItems([
      ...editedItems,
      { item: '', category: 'Lainnya', price: 0 }
    ]);
  };

  return (
    <div className="fixed inset-0 z-50 bg-gray-50 flex flex-col animate-fade-in-up">
      {/* Header */}
      <div className="bg-white px-6 py-4 shadow-sm border-b border-gray-100 flex justify-between items-center z-10">
        <div>
          <h2 className="text-lg font-bold text-gray-800">Periksa Hasil Scan</h2>
          <p className="text-xs text-gray-500">Koreksi nama dan harga sebelum disimpan.</p>
        </div>
        <button 
          onClick={onCancel}
          className="text-gray-400 hover:text-gray-600 text-sm font-medium"
        >
          Batal
        </button>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 pb-24">
        {editedItems.map((item, index) => (
          <div key={index} className="bg-white p-3 rounded-xl shadow-sm border border-gray-100 flex gap-3 items-start animate-fade-in">
            <div className="flex-1 space-y-2">
              <div className="flex gap-2">
                <input
                    type="text"
                    value={item.item}
                    onChange={(e) => handleChange(index, 'item', e.target.value)}
                    placeholder="Nama barang..."
                    className="flex-1 text-gray-800 font-medium border-b border-gray-100 focus:border-primary outline-none py-1 bg-transparent"
                />
                <div className="relative w-24">
                    <span className="absolute left-0 top-1 text-xs text-gray-400">Rp</span>
                    <input
                        type="number"
                        value={item.price || ''}
                        onChange={(e) => handleChange(index, 'price', Number(e.target.value))}
                        placeholder="0"
                        className="w-full pl-6 text-right text-gray-800 font-medium border-b border-gray-100 focus:border-primary outline-none py-1 bg-transparent"
                    />
                </div>
              </div>
              
              <select
                value={item.category}
                onChange={(e) => handleChange(index, 'category', e.target.value)}
                className="text-xs text-gray-500 bg-gray-50 rounded px-2 py-1 outline-none border-none w-full"
              >
                {CATEGORIES.map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
            <button 
              onClick={() => handleDelete(index)}
              className="text-gray-300 hover:text-red-500 p-1 mt-1"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>
          </div>
        ))}
        
        <button 
          onClick={handleAddItem}
          className="w-full py-3 border-2 border-dashed border-gray-300 rounded-xl text-gray-400 font-medium text-sm hover:border-primary hover:text-primary transition-colors flex items-center justify-center gap-2"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
          </svg>
          Tambah Item Manual
        </button>
      </div>

      {/* Footer Actions */}
      <div className="fixed bottom-0 left-0 right-0 bg-white p-4 border-t border-gray-100 flex justify-between items-center z-20 md:max-w-md md:mx-auto">
        <div className="text-xs text-gray-500">
          Total: <span className="font-bold text-gray-800">{editedItems.length} barang</span>
        </div>
        <button
          onClick={() => onSave(editedItems.filter(i => i.item.trim() !== ''))}
          disabled={editedItems.length === 0}
          className="bg-primary text-white px-6 py-3 rounded-xl font-bold shadow-lg shadow-emerald-200 active:scale-95 transition-transform disabled:opacity-50 disabled:shadow-none"
        >
          Simpan Semua
        </button>
      </div>
    </div>
  );
};