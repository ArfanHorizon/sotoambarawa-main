import React, { useState, useEffect } from 'react';
import { API_URL } from '../constants';
import Button from '../components/Button';
import Modal from '../components/Modal';
import PencilIcon from '../components/icons/PencilIcon';
import TrashIcon from '../components/icons/TrashIcon';

interface User {
  id_user: number;
  username: string;
  role: string;
  createdAt: string;
  updatedAt: string;
}

const UsersPage: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [form, setForm] = useState({ username: '', password: '', role: 'cashier' });
  const [error, setError] = useState('');

  const fetchUsers = async () => {
    try {
      const res = await fetch(`${API_URL}/api/users`);
      if (res.ok) setUsers(await res.json());
    } catch (err) {
      console.error('Fetch error', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchUsers(); }, []);

  const handleOpenModal = (user: User | null = null) => {
    setEditingUser(user);
    setError('');
    if (user) {
      setForm({ username: user.username, password: '', role: user.role });
    } else {
      setForm({ username: '', password: '', role: 'cashier' });
    }
    setIsModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.username) {
      setError('Username harus diisi');
      return;
    }
    if (!editingUser && !form.password) {
      setError('Password harus diisi');
      return;
    }

    try {
      const payload: any = { username: form.username, role: form.role };
      if (form.password) payload.password = form.password;

      const url = editingUser ? `${API_URL}/api/users/${editingUser.id_user}` : `${API_URL}/api/users`;
      const res = await fetch(url, {
        method: editingUser ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        setIsModalOpen(false);
        fetchUsers();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error || 'Gagal menyimpan');
      }
    } catch (err) {
      setError('Gagal terhubung ke server');
    }
  };

  const handleDelete = async (user: User) => {
    if (user.role === 'admin') {
      const adminCount = users.filter(u => u.role === 'admin').length;
      if (adminCount <= 1) {
        alert('Tidak bisa menghapus admin terakhir');
        return;
      }
    }
    if (!window.confirm(`Hapus akun "${user.username}"?`)) return;
    try {
      const res = await fetch(`${API_URL}/api/users/${user.id_user}`, { method: 'DELETE' });
      if (res.ok) {
        fetchUsers();
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.error || 'Gagal menghapus');
      }
    } catch (err) {
      alert('Gagal menghapus');
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64"><p className="text-gray-400 text-sm">Memuat data akun...</p></div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-end items-center">
        <Button onClick={() => handleOpenModal()}>+ Tambah Akun</Button>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-x-auto">
        <table className="w-full text-sm text-left text-gray-600">
          <thead className="text-xs text-gray-700 uppercase bg-gray-50">
            <tr>
              <th className="px-6 py-4 font-semibold">Username</th>
              <th className="px-6 py-4 font-semibold">Role</th>
              <th className="px-6 py-4 font-semibold">Dibuat</th>
              <th className="px-6 py-4 font-semibold text-center">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {users.map(user => (
              <tr key={user.id_user} className="bg-white border-b hover:bg-gray-50">
                <th scope="row" className="px-6 py-4 font-medium text-gray-900 whitespace-nowrap">{user.username}</th>
                <td className="px-6 py-4">
                  <span className={`px-2.5 py-1 text-xs font-semibold rounded-full capitalize ${
                    user.role === 'admin' ? 'bg-indigo-100 text-indigo-800' : 'bg-gray-100 text-gray-800'
                  }`}>
                    {user.role}
                  </span>
                </td>
                <td className="px-6 py-4">{new Date(user.createdAt).toLocaleDateString('id-ID', { dateStyle: 'medium' })}</td>
                <td className="px-6 py-4">
                  <div className="flex items-center justify-center space-x-2">
                    <button onClick={() => handleOpenModal(user)} className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-100 rounded-full transition-colors">
                      <PencilIcon className="w-4 h-4"/>
                    </button>
                    <button
                      onClick={() => handleDelete(user)}
                      className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-100 rounded-full transition-colors"
                    >
                      <TrashIcon className="w-4 h-4"/>
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {users.length === 0 && (
              <tr><td colSpan={4} className="text-center py-10 text-gray-500">Belum ada akun.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingUser ? 'Edit Akun' : 'Tambah Akun Baru'}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); handleSave(); }}>
          {error && (
            <div className="bg-red-50 text-red-700 px-4 py-2 rounded-lg text-sm border border-red-200">{error}</div>
          )}
          <div>
            <label className="block mb-2 text-sm font-medium text-gray-900">Username</label>
            <input type="text" value={form.username} onChange={e => setForm({ ...form, username: e.target.value })} className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-emerald-500 focus:border-emerald-500 block w-full p-2.5" required />
          </div>
          <div>
            <label className="block mb-2 text-sm font-medium text-gray-900">Role</label>
            <select value={form.role} onChange={e => setForm({ ...form, role: e.target.value })} className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-emerald-500 focus:border-emerald-500 block w-full p-2.5">
              <option value="cashier">Kasir</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div>
            <label className="block mb-2 text-sm font-medium text-gray-900">Password</label>
            <input type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} placeholder={editingUser ? 'Kosongkan jika tidak ganti' : 'Wajib diisi'} className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-emerald-500 focus:border-emerald-500 block w-full p-2.5" required={!editingUser} />
          </div>
          <div className="flex justify-end pt-4 space-x-3 border-t mt-6">
            <Button type="button" variant="secondary" onClick={() => setIsModalOpen(false)}>Batal</Button>
            <Button type="submit">Simpan</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default UsersPage;