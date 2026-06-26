import { X, Share2, Download, Image as ImageIcon } from 'lucide-react'
import { useState, useEffect } from 'react'
import React from 'react'
import { useSettings } from '../hooks/useSettings'

// ─── Canvas-based receipt image generator ───────────────────────────
function drawReceiptToCanvas(transaction, settings) {
  const W = 600; 
  const PAD = 40;
  const CONTENT_W = W - PAD * 2;
  const LINE_H = 28;
  const DASH = '- - - - - - - - - - - - - - - - - - - - -';

  // Pre-calculate height
  const items = transaction.items || [];
  let lines = 0;
  lines += 5;  
  lines += 4;  
  items.forEach((item) => { 
    lines += 2; 
    if (item.notes) lines += 1;
  }); 
  if (transaction.notes) {
    const estimatedNoteLines = Math.ceil(transaction.notes.length / 35) + 1;
    lines += estimatedNoteLines;
  }
  lines += 1;  
  lines += 5;  
  lines += 4;  // Extra space for dynamic footer
  const H = PAD * 2 + lines * LINE_H + 120;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  let y = PAD;

  const drawCenter = (text, fontSize, bold = false) => {
    if (!text) return;
    ctx.font = `${bold ? 'bold ' : ''}${fontSize}px 'Courier New', Courier, monospace`;
    ctx.fillStyle = '#222222';
    ctx.textAlign = 'center';
    ctx.fillText(text, W / 2, y);
    y += LINE_H;
  };

  const drawRow = (left, right, fontSize = 18, bold = false) => {
    ctx.font = `${bold ? 'bold ' : ''}${fontSize}px 'Courier New', Courier, monospace`;
    ctx.fillStyle = '#333333';
    ctx.textAlign = 'left';
    ctx.fillText(left, PAD, y);
    ctx.textAlign = 'right';
    ctx.fillText(right, W - PAD, y);
    y += LINE_H;
  };

  const drawDash = () => {
    ctx.font = '14px "Courier New", Courier, monospace';
    ctx.fillStyle = '#aaaaaa';
    ctx.textAlign = 'center';
    ctx.fillText(DASH, W / 2, y);
    y += LINE_H;
  };

  // ── Header ──
  drawCenter(settings.store_name?.toUpperCase() || 'SOTO BENING AMBARAWA', 22, true);
  drawCenter(settings.store_address, 14);
  drawCenter(settings.store_phone, 14);
  y += 8;
  drawDash();
  drawCenter(settings.receipt_header, 14, true);
  y += 8;
  drawDash();

  // ── Order Info ──
  const orderNo = transaction.id_transaction
    ? `TRX-${new Date().toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: '2-digit' }).replace(/\//g, '')}${transaction.id_transaction}`
    : transaction.orderNo;
  drawRow('No. Order', orderNo, 16);
  if (transaction.queueNo) {
    drawRow('Antrian', `#${transaction.queueNo}`, 18, true);
  }
  drawRow('Kasir', transaction.cashierName || 'Owner', 16);
  drawRow('Pelanggan', transaction.customerName || 'Umum / Guest', 16);
  drawRow('Tanggal', transaction.timestamp || '', 16);
  if (transaction.notes) {
    y += 4;
    ctx.font = 'bold 15px "Courier New", Courier, monospace';
    ctx.fillText('CATATAN:', PAD, y);
    y += 22;
    ctx.font = 'italic 15px "Courier New", Courier, monospace';
    const words = transaction.notes.split(' ');
    let line = '';
    for (let n = 0; n < words.length; n++) {
      let testLine = line + words[n] + ' ';
      if (ctx.measureText(testLine).width > CONTENT_W && n > 0) {
        ctx.fillText(line, PAD, y);
        line = words[n] + ' ';
        y += 22;
      } else {
        line = testLine;
      }
    }
    ctx.fillText(line, PAD, y);
    y += 10;
  }
  drawDash();

  // ── Items ──
  items.forEach(item => {
    const name = item.menuName || item.name;
    ctx.font = 'bold 17px "Courier New", Courier, monospace';
    ctx.fillStyle = '#111111';
    ctx.textAlign = 'left';
    ctx.fillText(name, PAD, y);
    y += LINE_H;

    if (item.notes) {
      ctx.font = 'italic 14px "Courier New", Courier, monospace';
      ctx.fillStyle = '#666666';
      ctx.fillText(`* ${item.notes}`, PAD + 10, y);
      y += 20;
    }

    ctx.font = 'bold 17px "Courier New", Courier, monospace';
    ctx.fillStyle = '#111111';
    const qtyText = `${item.quantity} x ${item.price.toLocaleString('id-ID')}`;
    const totalText = (item.quantity * item.price).toLocaleString('id-ID');
    drawRow(qtyText, totalText, 16);
  });

  drawDash();

  // ── Totals ──
  drawRow('Sub Total', transaction.total.toLocaleString('id-ID'), 17, true);
  drawRow('TOTAL', transaction.total.toLocaleString('id-ID'), 20, true);
  y += 4;
  drawRow(`Bayar (${transaction.method})`, (transaction.received || 0).toLocaleString('id-ID'), 16);
  drawRow('Kembali', (transaction.change || 0).toLocaleString('id-ID'), 16);
  drawDash();

  // ── Footer ──
  y += 8;
  drawCenter(settings.receipt_footer, 16, true);
  y += LINE_H + 4;
  ctx.font = 'bold 12px "Courier New", Courier, monospace';
  ctx.fillStyle = '#aaaaaa';
  ctx.fillText('POWERED BY POST.', W / 2, y);

  return canvas;
}

// ─── Visual receipt preview component ───────────────────────────────
export const ThermalReceipt = React.forwardRef(({ transaction, className = "" }, ref) => {
  const { settings } = useSettings();
  if (!transaction) return null;
  
  const orderNo = transaction.id_transaction 
    ? `TRX-${new Date().toLocaleDateString('id-ID', {day:'2-digit', month:'2-digit', year:'2-digit'}).replace(/\//g,'')}${transaction.id_transaction}` 
    : transaction.orderNo;

  return (
    <div ref={ref} className={`mx-auto w-[300px] bg-white border border-gray-100 rounded-sm p-8 text-center font-mono text-[10px] text-gray-700 space-y-5 leading-relaxed relative ${className}`}>
      <div className="space-y-1">
        <h4 className="font-black text-[11px] text-black uppercase tracking-widest">{settings.store_name}</h4>
        <p className="whitespace-pre-line">{settings.store_address}</p>
        <p>{settings.store_phone}</p>
      </div>

      <div className="border-y border-dashed border-gray-300 py-2 italic font-bold">
        {settings.receipt_header}
      </div>
      
      <div className="pt-2 space-y-1 text-left">
        <div className="flex justify-between">
          <span>No. Order :</span>
          <span className="font-black">{orderNo}</span>
        </div>
        <div className="flex justify-between">
          <span>Kasir :</span>
          <span>{transaction.cashierName || 'Owner'}</span>
        </div>
        <div className="flex justify-between">
          <span>Pelanggan :</span>
          <span>{transaction.customerName || 'Umum / Guest'}</span>
        </div>
        {transaction.queueNo && (
          <div className="flex justify-between border-y border-dashed border-gray-200 py-1 my-1">
            <span className="font-bold">ANTRIAN :</span>
            <span className="font-black text-[12px]">#{transaction.queueNo}</span>
          </div>
        )}
        <div className="flex justify-between">
          <span>Tanggal :</span>
          <span>{transaction.timestamp}</span>
        </div>
        {transaction.notes && (
          <div className="pt-2 mt-1 border-t border-dotted border-gray-200">
            <span className="font-bold block mb-0.5">CATATAN:</span>
            <p className="italic leading-tight">{transaction.notes}</p>
          </div>
        )}
      </div>

      <div className="border-t border-dashed border-gray-300 pt-4 space-y-3 text-left">
        {(transaction.items || []).map((item, idx) => (
          <div key={idx} className="space-y-0.5">
            <span className="block font-black text-black">{item.menuName || item.name}</span>
            {item.notes && <span className="block text-gray-500 italic pl-2 leading-tight"> * {item.notes}</span>}
            <div className="flex justify-between">
              <span>{item.quantity} x {item.price.toLocaleString('id-ID')}</span>
              <span className="font-bold">{(item.quantity * item.price).toLocaleString('id-ID')}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="border-t border-dashed border-gray-300 pt-4 space-y-1">
        <div className="flex justify-between font-bold">
          <span>Sub Total</span>
          <span>{transaction.total.toLocaleString('id-ID')}</span>
        </div>
        <div className="flex justify-between font-black text-[11px] pt-1 border-t border-gray-200">
          <span>TOTAL</span>
          <span>{transaction.total.toLocaleString('id-ID')}</span>
        </div>
        <div className="flex justify-between pt-2">
          <span>Bayar ({transaction.method})</span>
          <span>{transaction.received?.toLocaleString('id-ID') || '0'}</span>
        </div>
        <div className="flex justify-between">
          <span>Kembali</span>
          <span>{transaction.change?.toLocaleString('id-ID') || '0'}</span>
        </div>
      </div>

      <div className="pt-6 pb-2 text-center">
        <p className="italic font-bold mb-4">{settings.receipt_footer}</p>
        <div className="font-black tracking-[0.2em] text-[8px] text-black">
          POWERED BY POST.
        </div>
      </div>
    </div>
  );
});

// ─── Main Modal ─────────────────────────────────────────────────────
export default function ShareReceiptModal({ transaction, onClose }) {
  const [isCapturing, setIsCapturing] = useState(false);
  const { settings, loading } = useSettings();

  if (!transaction || loading) return null;

  const generateImageBlob = () => {
    return new Promise((resolve, reject) => {
      try {
        const canvas = drawReceiptToCanvas(transaction, settings);
        canvas.toBlob((blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Canvas toBlob returned null'));
        }, 'image/png', 1.0);
      } catch (err) {
        reject(err);
      }
    });
  };

  const handleDownloadImage = async () => {
    setIsCapturing(true);
    try {
      const blob = await generateImageBlob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.download = `struk-${transaction.id_transaction || Date.now()}.png`;
      link.href = url;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Download error", err);
      alert("Gagal mengunduh gambar struk: " + err.message);
    } finally {
      setIsCapturing(false);
    }
  };

  const handleShareAsImage = async () => {
    setIsCapturing(true);
    try {
      const blob = await generateImageBlob();
      const file = new File([blob], `struk-${transaction.id_transaction || 'pos'}.png`, { type: 'image/png' });

      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `Struk ${settings.store_name}`,
        });
      } else {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.download = `struk-${transaction.id_transaction || 'pos'}.png`;
        link.href = url;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        alert("Gambar struk telah diunduh. Silakan lampirkan file tersebut saat mengirim ke WhatsApp.");
      }
    } catch (err) {
      console.error("Share error", err);
      alert("Gagal membagikan gambar struk: " + err.message);
    } finally {
      setIsCapturing(false);
    }
  };

  const handleWhatsAppText = () => {
    const receiptContent = `
${settings.store_name}
${settings.store_address}
${settings.store_phone}
----------------------------
${settings.receipt_header}
----------------------------
No. Order : ${transaction.id_transaction 
  ? `TRX-${new Date().toLocaleDateString('id-ID', {day:'2-digit', month:'2-digit', year:'2-digit'}).replace(/\//g,'')}${transaction.id_transaction}` 
  : transaction.orderNo}
Kasir     : ${transaction.cashierName || 'Owner'}
Pelanggan : ${transaction.customerName || 'Umum / Guest'}
Tanggal   : ${transaction.timestamp}${transaction.queueNo ? `\nANTRIAN   : #${transaction.queueNo}` : ''}${transaction.notes ? `\nCatatan   : ${transaction.notes}` : ''}
----------------------------
${(transaction.items || []).map(item => `
${item.menuName || item.name}${item.notes ? `\n  * ${item.notes}` : ''}
${item.quantity} x ${item.price.toLocaleString('id-ID')}    ${(item.quantity * item.price).toLocaleString('id-ID')}`).join('\n')}
----------------------------
Sub Total  : ${transaction.total.toLocaleString('id-ID')}
TOTAL      : ${transaction.total.toLocaleString('id-ID')}
----------------------------
Bayar (${transaction.method}) : ${transaction.received?.toLocaleString('id-ID') || 0}
Kembali    : ${transaction.change?.toLocaleString('id-ID') || 0}
----------------------------
${settings.receipt_footer}
`.trim();
    const encodedText = encodeURIComponent(receiptContent);
    window.open(`https://wa.me/?text=${encodedText}`, '_blank');
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-[300] flex items-end sm:items-center justify-center p-0 sm:p-6 backdrop-blur-sm no-print">
      <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-md overflow-hidden shadow-2xl transition-all animate-in slide-in-from-bottom duration-300 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50 shrink-0">
          <h3 className="font-black text-gray-800 uppercase text-[10px] tracking-widest">Bagikan Struk</h3>
          <button onClick={onClose} className="p-2 text-gray-400 hover:text-gray-600 rounded-full hover:bg-white transition-colors">
            <X size={24} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto no-scrollbar flex-1 bg-gray-50/50">
          <div className="flex justify-center mb-4">
            <div className="bg-white p-3 rounded-xl shadow-md border border-gray-100">
               <ThermalReceipt transaction={transaction} />
            </div>
          </div>

          <div className="mt-6 space-y-3">
            <button 
              onClick={handleShareAsImage}
              disabled={isCapturing}
              className={`w-full bg-[#25D366] text-white py-4 rounded-xl font-black text-xs uppercase tracking-widest shadow-lg shadow-green-900/10 hover:bg-green-600 transition-all active:scale-[0.98] flex items-center justify-center gap-2 ${isCapturing ? 'opacity-70 animate-pulse' : ''}`}
            >
              {isCapturing ? 'Menyiapkan Gambar...' : (
                <>
                  <ImageIcon size={18} />
                  Bagikan Gambar ke WhatsApp
                </>
              )}
            </button>

            <button 
              onClick={handleWhatsAppText}
              className="w-full bg-[#001D3D] text-white py-4 rounded-xl font-black text-xs uppercase tracking-widest shadow-lg shadow-blue-900/10 hover:bg-black transition-all active:scale-[0.98] flex items-center justify-center gap-2"
            >
              <Share2 size={18} />
              Bagikan Teks ke WhatsApp
            </button>

            <button 
              onClick={handleDownloadImage}
              disabled={isCapturing}
              className="w-full flex items-center justify-center gap-2 py-4 border-2 border-gray-900 rounded-xl font-black text-xs uppercase tracking-widest text-gray-900 hover:bg-gray-50 transition-all active:scale-[0.98]"
            >
              <Download size={18} />
              Unduh Gambar Struk
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
