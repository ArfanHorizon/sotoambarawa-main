import { useState, useEffect } from 'react'
import { fetchWithAuth } from '../utils/api'

export function useSettings() {
  const [settings, setSettings] = useState({
    store_name: 'Soto Bening Ambarawa',
    store_address: 'Jl. Jenderal Sudirman No. 123',
    store_phone: '0812-3456-7890',
    receipt_header: 'Selamat Datang!',
    receipt_footer: 'Terima Kasih Atas Kunjungan Anda',
    printer_name: '',
    printer_type: '58mm'
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      try {
        const res = await fetchWithAuth('/api/settings')
        if (res.ok) {
          const data = await res.json()
          setSettings(prev => ({ ...prev, ...data }))
        }
      } catch (e) {
        console.error('Failed to load settings', e)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  return { settings, loading }
}
