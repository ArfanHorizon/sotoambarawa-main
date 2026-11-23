import dotenv from 'dotenv';
dotenv.config();
import { buildFinancialSummary, buildOnlineOrders, buildStockStatus, buildRestockAdvice } from '../src/services/telegramBotService';
import { notificationService } from '../src/services/notificationService';

(async () => {
  const sum = await buildFinancialSummary('today');
  console.log(sum, '\n');
  console.log((await buildOnlineOrders()).slice(0, 300), '\n');
  console.log((await buildStockStatus()).slice(0, 300), '\n');
  console.log((await buildRestockAdvice()).slice(0, 300), '\n');
  await notificationService.sendReport(sum, 'Laporan Penjualan Harian (Uji)');
  console.log('REPORT SENT to Telegram & Discord');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });

