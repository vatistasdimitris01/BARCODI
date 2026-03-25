/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import * as XLSX from 'xlsx';
import { Camera, Download, Trash2, Scan, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface ScannedItem {
  id: string;
  barcode: string;
  productName: string;
  timestamp: string;
}

export default function App() {
  const [scannedItems, setScannedItems] = useState<ScannedItem[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [loading, setLoading] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastScannedRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(console.error);
      }
    };
  }, []);

  const fetchProductName = async (barcode: string) => {
    try {
      // Using Open Food Facts API as a free, no-key lookup
      const response = await fetch(`https://world.openfoodfacts.org/api/v0/product/${barcode}.json`);
      const data = await response.json();
      if (data.status === 1 && data.product) {
        return data.product.product_name || data.product.generic_name || 'Unknown Product';
      }
      return 'Product Not Found';
    } catch (error) {
      console.error('Error fetching product name:', error);
      return 'Lookup Failed';
    }
  };

  const startScanner = async () => {
    try {
      setIsScanning(true);
      const html5QrCode = new Html5Qrcode("reader");
      scannerRef.current = html5QrCode;

      const config = {
        fps: 20, // High FPS for fast scanning
        qrbox: (viewfinderWidth: number, viewfinderHeight: number) => {
          // Full camera feed scanning
          return { width: viewfinderWidth * 0.8, height: viewfinderHeight * 0.8 };
        },
        aspectRatio: 1.0
      };

      await html5QrCode.start(
        { facingMode: "environment" },
        config,
        async (decodedText) => {
          // Prevent multiple scans of the same barcode in short succession
          if (decodedText === lastScannedRef.current) return;
          lastScannedRef.current = decodedText;
          setTimeout(() => { lastScannedRef.current = null; }, 3000);

          setLoading(true);
          const productName = await fetchProductName(decodedText);
          
          const newItem: ScannedItem = {
            id: crypto.randomUUID(),
            barcode: decodedText,
            productName,
            timestamp: new Date().toLocaleString(),
          };

          setScannedItems(prev => [newItem, ...prev]);
          setLoading(false);
          
          // Optional: Vibrate on success
          if (navigator.vibrate) navigator.vibrate(200);
        },
        (errorMessage) => {
          // Ignore errors during scanning
        }
      );
    } catch (err) {
      console.error("Error starting scanner:", err);
      setIsScanning(false);
    }
  };

  const stopScanner = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current = null;
        setIsScanning(false);
      } catch (err) {
        console.error("Error stopping scanner:", err);
      }
    }
  };

  const downloadExcel = () => {
    if (scannedItems.length === 0) return;

    const data = scannedItems.map(item => ({
      'Barcode': item.barcode,
      'Product Name': item.productName,
      'Scanned At': item.timestamp
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Scanned Barcodes");
    
    // Generate buffer and download
    XLSX.writeFile(workbook, `barcodes_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const removeItem = (id: string) => {
    setScannedItems(prev => prev.filter(item => item.id !== id));
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white font-sans p-4 md:p-8">
      <div className="max-w-2xl mx-auto space-y-8">
        <header className="text-center space-y-2">
          <h1 className="text-3xl font-bold tracking-tight">Barcode Scanner</h1>
          <p className="text-gray-400 text-sm">Scan products and export to Excel instantly</p>
        </header>

        <main className="space-y-6">
          {/* Scanner Area */}
          <div className="relative aspect-square md:aspect-video bg-[#151515] rounded-2xl overflow-hidden border border-[#252525] shadow-2xl">
            <div id="reader" className="w-full h-full"></div>
            
            {!isScanning && (
              <div className="absolute inset-0 flex flex-col items-center justify-center space-y-4 bg-[#151515]">
                <div className="w-20 h-20 rounded-full bg-[#1a1a1a] flex items-center justify-center border border-[#333]">
                  <Camera className="w-10 h-10 text-gray-500" />
                </div>
                <p className="text-gray-500 font-medium">Camera is off</p>
              </div>
            )}

            {loading && (
              <div className="absolute inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-10">
                <div className="flex flex-col items-center space-y-3">
                  <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
                  <p className="text-sm font-medium">Looking up product...</p>
                </div>
              </div>
            )}
          </div>

          {/* Controls */}
          <div className="flex flex-col sm:flex-row gap-4 items-center justify-between bg-[#151515] p-4 rounded-xl border border-[#252525]">
            <div className="flex items-center gap-4 w-full sm:w-auto">
              <button
                onClick={() => {}}
                className="p-3 rounded-lg bg-[#252525] hover:bg-[#333] transition-colors border border-[#333]"
                title="Toggle Camera"
              >
                <Camera className="w-5 h-5 text-gray-400" />
              </button>
              
              <button
                onClick={isScanning ? stopScanner : startScanner}
                className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-8 py-3 rounded-lg font-semibold transition-all ${
                  isScanning 
                    ? 'bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500/20' 
                    : 'bg-blue-600 text-white hover:bg-blue-700 shadow-lg shadow-blue-900/20'
                }`}
              >
                {isScanning ? 'Stop Scanning' : 'Start Scanning'}
                {!isScanning && <Scan className="w-4 h-4" />}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-gray-500 bg-[#252525] px-2 py-1 rounded border border-[#333]">
                3x
              </span>
            </div>
          </div>

          {/* List Header */}
          <div className="flex items-center justify-between pt-4">
            <h2 className="text-sm font-medium text-gray-400 uppercase tracking-wider">
              {scannedItems.length} items
            </h2>
            <button
              onClick={downloadExcel}
              disabled={scannedItems.length === 0}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600/10 text-blue-500 text-sm font-semibold border border-blue-500/20 hover:bg-blue-600/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              <Download className="w-4 h-4" />
              Download Excel
            </button>
          </div>

          {/* Scanned Items List */}
          <div className="space-y-3">
            <AnimatePresence initial={false}>
              {scannedItems.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="py-12 text-center"
                >
                  <p className="text-gray-600 italic">No barcodes scanned yet</p>
                </motion.div>
              ) : (
                scannedItems.map((item) => (
                  <motion.div
                    key={item.id}
                    layout
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="group bg-[#151515] p-4 rounded-xl border border-[#252525] flex items-center justify-between hover:border-[#333] transition-all"
                  >
                    <div className="space-y-1">
                      <h3 className="font-semibold text-gray-200">{item.productName}</h3>
                      <div className="flex items-center gap-3 text-xs text-gray-500 font-mono">
                        <span>{item.barcode}</span>
                        <span className="w-1 h-1 rounded-full bg-gray-700"></span>
                        <span>{item.timestamp}</span>
                      </div>
                    </div>
                    <button
                      onClick={() => removeItem(item.id)}
                      className="p-2 text-gray-600 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-all"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </motion.div>
                ))
              )}
            </AnimatePresence>
          </div>
        </main>
      </div>
    </div>
  );
}
