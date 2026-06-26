const payload = {
  orderType: 'Makan di tempat',
  paymentType: 'CASH',
  totalAmount: 35000,
  notes: '',
  customerName: 'Umum / Guest',
  items: [
    { name: 'Soto Ayam', price: 15000, quantity: 2 },
    { name: 'Es Teh', price: 5000, quantity: 1 }
  ],
  cashierName: 'Kasir'
};

fetch('http://localhost:3001/api/transactions', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(payload)
})
  .then(res => {
    console.log('Status:', res.status);
    return res.text();
  })
  .then(text => console.log('Response:', text))
  .catch(err => console.error('Error:', err));
