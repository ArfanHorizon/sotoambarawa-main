import React, { useState, useEffect } from 'react';
import { fetchWithAuth } from '../api';
import Modal from '../components/Modal';
import { 
  UserPlus, 
  Shield, 
  ShieldCheck, 
  KeyRound, 
  Eye, 
  EyeOff, 
  Pencil, 
  Trash2, 
  CheckCircle, 
  AlertCircle, 
  User as UserIcon,
  RefreshCw
} from 'lucide-react';

interface User {
  id_user: number;
  username: string;
  role: 'admin' | 'cashier' | string;
  createdAt: string;
  updatedAt: string;
}

const UsersPage: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [form, setForm] = useState({ username: '', password: '', role: 'cashier' });
  const [showPassword, setShowPassword] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [modalError, setModalError] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Get current logged-in user from localStorage
  const currentLoggedInUser = (() => {
    try {
      const stored = localStorage.getItem('user');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  })();

  const showFeedback = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => {
      setFeedback(null);
    }, 5000);
  };

  const fetchUsers = async () => {
    try {
      const res = await fetchWithAuth('/api/users');
      if (res.ok) {
        const data = await res.json();
        setUsers(data);
      } else {
        const err = await res.json().catch(() => ({}));
        showFeedback('error', err.error || 'Gagal memuat daftar akun');
      }
    } catch (err) {
      console.error('Fetch users error', err);
      showFeedback('error', 'Tidak dapat terhubung ke server');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleOpenModal = (user: User | null = null) => {
    setEditingUser(user);
    setModalError('');
    setShowPassword(false);
    if (user) {
      setForm({
        username: user.username,
        password: '',
        role: user.role
      });
    } else {
      setForm({ username: '', password: '', role: 'cashier' });
    }
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError('');

    const cleanUsername = form.username.trim();
    if (!cleanUsername) {
      setModalError('Username wajib diisi');
      return;
    }
    if (cleanUsername.length < 3) {
      setModalError('Username minimal 3 karakter');
      return;
    }

    if (!editingUser && !form.password) {
      setModalError('Password wajib diisi untuk akun baru');
      return;
    }

    if (form.password && form.password.length < 6) {
      setModalError('Password minimal 6 karakter');
      return;
    }

    setIsSaving(true);
    try {
      const payload: any = {
        username: cleanUsername,
        role: form.role
      };
      if (form.password && form.password.trim() !== '') {
        payload.password = form.password;
      }

      const endpoint = editingUser ? `/api/users/${editingUser.id_user}` : '/api/users';
      const method = editingUser ? 'PUT' : 'POST';

      const res = await fetchWithAuth(endpoint, {
        method,
        body: JSON.stringify(payload)
      });

      const data = await res.json().catch(() => ({}));

      if (res.ok) {
        setIsModalOpen(false);
        showFeedback('success', editingUser 
          ? `Akun "${cleanUsername}" berhasil diperbarui!` 
          : `Akun baru "${cleanUsername}" berhasil dibuat!`
        );
        fetchUsers();
      } else {
        setModalError(data.error || 'Gagal menyimpan data akun');
      }
    } catch (err) {
      setModalError('Terjadi kesalahan jaringan atau server');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (user: User) => {
    if (currentLoggedInUser && currentLoggedInUser.id_user === user.id_user) {
      showFeedback('error', 'Anda tidak dapat menghapus akun yang sedang Anda gunakan saat ini.');
      return;
    }

    if (user.role === 'admin') {
      const adminCount = users.filter(u => u.role === 'admin').length;
      if (adminCount <= 1) {
        showFeedback('error', 'Tidak bisa menghapus akun admin terakhir. Sistem memerlukan minimal satu admin.');
        return;
      }
    }

    if (!window.confirm(`Yakin ingin menghapus akun "${user.username}" (${user.role.toUpperCase()}) secara permanen?`)) {
      return;
    }

    try {
      const res = await fetchWithAuth(`/api/users/${user.id_user}`, {
        method: 'DELETE'
      });
      const data = await res.json().catch(() => ({}));

      if (res.ok) {
        showFeedback('success', `Akun "${user.username}" berhasil dihapus.`);
        fetchUsers();
      } else {
        showFeedback('error', data.error || 'Gagal menghapus akun');
      }
    } catch (err) {
      showFeedback('error', 'Gagal menghubungi server');
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Top Banner & Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-gray-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)]">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-2xl bg-[#001D3D] text-white shadow-md shadow-blue-900/20">
              <ShieldCheck size={22} />
            </div>
            <div>
              <h2 className="text-xl font-black text-gray-900 tracking-tight">Manajemen Akun & Role</h2>
              <p className="text-xs text-gray-500 font-medium mt-0.5">Kelola kredensial login, peran hak akses (Admin vs Kasir), dan pengaturan password.</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchUsers}
            className="p-3 text-gray-500 hover:text-gray-800 bg-gray-50 hover:bg-gray-100 rounded-2xl transition-all border border-gray-200"
            title="Muat Ulang Data"
          >
            <RefreshCw size={18} />
          </button>
          <button 
            onClick={() => handleOpenModal()} 
            className="flex items-center gap-2 bg-[#001D3D] hover:bg-[#002d5e] text-white px-5 py-3 rounded-2xl font-bold text-sm shadow-lg shadow-blue-900/20 transition-all active:scale-95"
          >
            <UserPlus size={18} />
            Tambah Akun Baru
          </button>
        </div>
      </div>

      {/* Feedback Toast */}
      {feedback && (
        <div className={`p-4 rounded-2xl flex items-center gap-3 transition-all ${
          feedback.type === 'success' 
            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' 
            : 'bg-rose-50 text-rose-800 border border-rose-200'
        }`}>
          {feedback.type === 'success' ? (
            <CheckCircle size={20} className="text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle size={20} className="text-rose-600 shrink-0" />
          )}
          <p className="text-sm font-semibold">{feedback.message}</p>
        </div>
      )}

      {/* Users Table */}
      <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-gray-400">
            <div className="w-10 h-10 border-4 border-gray-200 border-t-[#001D3D] rounded-full animate-spin mb-3"></div>
            <p className="text-sm font-medium">Memuat data pengguna...</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-gray-500 uppercase bg-gray-50/80 border-b border-gray-100">
                <tr>
                  <th className="px-6 py-4 font-bold tracking-wider">Pengguna</th>
                  <th className="px-6 py-4 font-bold tracking-wider">Peran (Role)</th>
                  <th className="px-6 py-4 font-bold tracking-wider">Terdaftar Sejak</th>
                  <th className="px-6 py-4 font-bold tracking-wider">Terakhir Diedit</th>
                  <th className="px-6 py-4 font-bold tracking-wider text-center">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {users.map(user => {
                  const isCurrent = currentLoggedInUser && currentLoggedInUser.id_user === user.id_user;
                  const isAdmin = user.role === 'admin';

                  return (
                    <tr key={user.id_user} className="hover:bg-gray-50/60 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className={`w-10 h-10 rounded-2xl flex items-center justify-center font-bold text-sm ${
                            isAdmin 
                              ? 'bg-blue-100 text-blue-900 border border-blue-200' 
                              : 'bg-emerald-100 text-emerald-900 border border-emerald-200'
                          }`}>
                            {user.username.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-gray-900">{user.username}</span>
                              {isCurrent && (
                                <span className="bg-blue-50 text-blue-700 text-[10px] font-black px-2 py-0.5 rounded-full border border-blue-200">
                                  Anda
                                </span>
                              )}
                            </div>
                            <span className="text-xs text-gray-400">ID: #{user.id_user}</span>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider ${
                          isAdmin 
                            ? 'bg-[#001D3D] text-white shadow-sm' 
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        }`}>
                          <Shield size={12} />
                          {isAdmin ? 'Admin' : 'Kasir'}
                        </span>
                      </td>



                      <td className="px-6 py-4 text-xs text-gray-500 font-medium">
                        {new Date(user.createdAt).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric'
                        })}
                      </td>

                      <td className="px-6 py-4 text-xs font-medium">
                        {user.updatedAt ? (
                          <div className="flex flex-col">
                            <span className="text-gray-700 font-semibold">
                              {new Date(user.updatedAt).toLocaleDateString('id-ID', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric'
                              })}
                            </span>
                            <span className="text-[11px] text-gray-400">
                              {new Date(user.updatedAt).toLocaleTimeString('id-ID', {
                                hour: '2-digit',
                                minute: '2-digit'
                              })} WIB
                            </span>
                          </div>
                        ) : (
                          <span className="text-gray-400">-</span>
                        )}
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex items-center justify-center gap-2">
                          <button 
                            onClick={() => handleOpenModal(user)} 
                            className="p-2 text-blue-600 hover:bg-blue-50 rounded-xl transition-colors font-medium text-xs flex items-center gap-1"
                            title="Edit Akun & Reset Password"
                          >
                            <Pencil size={15} />
                            <span className="hidden sm:inline">Kelola</span>
                          </button>

                          <button
                            onClick={() => handleDelete(user)}
                            disabled={isCurrent}
                            className={`p-2 rounded-xl transition-colors font-medium text-xs flex items-center gap-1 ${
                              isCurrent 
                                ? 'text-gray-300 cursor-not-allowed' 
                                : 'text-rose-600 hover:bg-rose-50'
                            }`}
                            title={isCurrent ? 'Tidak bisa menghapus akun sendiri' : 'Hapus Akun'}
                          >
                            <Trash2 size={15} />
                            <span className="hidden sm:inline">Hapus</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}

                {users.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-center py-12 text-gray-400 font-medium">
                      Belum ada data akun pengguna terdaftar.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Tambah / Edit Akun */}
      <Modal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        title={editingUser ? `Kelola Akun: ${editingUser.username}` : 'Tambah Akun Pengguna Baru'}
      >
        <form className="space-y-5" onSubmit={handleSave}>
          {modalError && (
            <div className="bg-rose-50 text-rose-700 p-3.5 rounded-2xl text-xs font-semibold border border-rose-200 flex items-center gap-2">
              <AlertCircle size={16} className="shrink-0" />
              <span>{modalError}</span>
            </div>
          )}

          {/* Username Input */}
          <div>
            <label className="block mb-1.5 text-xs font-bold text-gray-700">Username</label>
            <div className="relative">
              <span className="absolute left-3.5 top-3 text-gray-400">
                <UserIcon size={18} />
              </span>
              <input 
                type="text" 
                value={form.username} 
                onChange={e => setForm({ ...form, username: e.target.value })} 
                className="bg-gray-50 border border-gray-200 text-gray-900 text-sm rounded-2xl focus:ring-2 focus:ring-[#001D3D] focus:border-[#001D3D] block w-full p-2.5 pl-11 transition-all" 
                placeholder="misal: kasir_ambarawa" 
                required 
              />
            </div>
            <p className="text-[11px] text-gray-400 mt-1 ml-1">Digunakan untuk login di aplikasi kasir atau dasbor admin.</p>
          </div>

          {/* Role Selection */}
          <div>
            <label className="block mb-1.5 text-xs font-bold text-gray-700">Peran Hak Akses (Role)</label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setForm({ ...form, role: 'cashier' })}
                className={`p-3.5 rounded-2xl border text-left transition-all flex flex-col gap-1 ${
                  form.role === 'cashier' 
                    ? 'border-emerald-600 bg-emerald-50/50 ring-2 ring-emerald-500/20' 
                    : 'border-gray-200 bg-white hover:bg-gray-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-gray-900">Kasir (POS)</span>
                  <div className={`w-3.5 h-3.5 rounded-full border-2 ${
                    form.role === 'cashier' ? 'border-emerald-600 bg-emerald-600' : 'border-gray-300'
                  }`} />
                </div>
                <p className="text-[11px] text-gray-500">Aplikasi POS Kasir & pesanan online (Tidak dapat login ke Dashboard Admin).</p>
              </button>

              <button
                type="button"
                onClick={() => setForm({ ...form, role: 'admin' })}
                className={`p-3.5 rounded-2xl border text-left transition-all flex flex-col gap-1 ${
                  form.role === 'admin' 
                    ? 'border-[#001D3D] bg-blue-50/50 ring-2 ring-blue-900/20' 
                    : 'border-gray-200 bg-white hover:bg-gray-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-gray-900">Admin</span>
                  <div className={`w-3.5 h-3.5 rounded-full border-2 ${
                    form.role === 'admin' ? 'border-[#001D3D] bg-[#001D3D]' : 'border-gray-300'
                  }`} />
                </div>
                <p className="text-[11px] text-gray-500">Akses penuh dasbor, kelola akun, menu, dan laporan.</p>
              </button>
            </div>
          </div>



          {/* Password Input */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-gray-700">
                {editingUser ? 'Ubah / Reset Password' : 'Password Akun'}
              </label>
              {editingUser && (
                <span className="text-[10px] text-gray-400 font-semibold">Opsional jika tidak diganti</span>
              )}
            </div>

            <div className="relative">
              <span className="absolute left-3.5 top-3 text-gray-400">
                <KeyRound size={18} />
              </span>
              <input 
                type={showPassword ? 'text' : 'password'} 
                value={form.password} 
                onChange={e => setForm({ ...form, password: e.target.value })} 
                placeholder={editingUser ? 'Kosongkan jika tidak ingin mengganti password' : 'Wajib diisi (min. 6 karakter)'} 
                className="bg-gray-50 border border-gray-200 text-gray-900 text-sm rounded-2xl focus:ring-2 focus:ring-[#001D3D] focus:border-[#001D3D] block w-full p-2.5 pl-11 pr-11 transition-all" 
                required={!editingUser} 
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-2.5 text-gray-400 hover:text-gray-600 p-0.5 rounded-lg"
                title={showPassword ? 'Sembunyikan password' : 'Lihat password'}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            <p className="text-[11px] text-gray-400 mt-1 ml-1">
              {editingUser 
                ? 'Ketikkan password baru di atas jika ingin mereset password akun ini.' 
                : 'Gunakan minimal 6 karakter kombinasi huruf atau angka.'}
            </p>
          </div>

          {/* Metadata info when editing */}
          {editingUser && (
            <div className="p-3.5 bg-gray-50 rounded-2xl border border-gray-200 text-xs text-gray-500 space-y-1.5">
              <div className="flex justify-between items-center">
                <span>Didaftarkan pada:</span>
                <span className="font-semibold text-gray-700">
                  {new Date(editingUser.createdAt).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric'
                  })}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span>Terakhir diedit:</span>
                <span className="font-bold text-[#001D3D]">
                  {editingUser.updatedAt ? (
                    `${new Date(editingUser.updatedAt).toLocaleDateString('id-ID', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric'
                    })}, ${new Date(editingUser.updatedAt).toLocaleTimeString('id-ID', {
                      hour: '2-digit',
                      minute: '2-digit'
                    })} WIB`
                  ) : '-'}
                </span>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
            <button 
              type="button" 
              onClick={() => setIsModalOpen(false)}
              className="px-5 py-2.5 rounded-2xl text-sm font-bold text-gray-600 hover:bg-gray-100 transition-colors"
            >
              Batal
            </button>
            <button 
              type="submit" 
              disabled={isSaving}
              className="bg-[#001D3D] hover:bg-[#002d5e] text-white px-6 py-2.5 rounded-2xl text-sm font-bold shadow-md shadow-blue-900/20 transition-all active:scale-95 disabled:opacity-70 flex items-center gap-2"
            >
              {isSaving && <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>}
              {isSaving ? 'Menyimpan...' : 'Simpan Akun'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default UsersPage;