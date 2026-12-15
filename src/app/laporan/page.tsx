'use client';

import React, { useState, useEffect } from 'react';
import { useApp } from '@/context/AppContext';
import PrintHeader from '@/components/PrintHeader';
import { formatCurrency, formatDate } from '@/lib/formatters';
import * as XLSX from 'xlsx';
import {
  FileSpreadsheet,
  Printer,
  Search,
  Filter,
  RefreshCw,
  Users,
  CheckCircle2,
  Calendar,
  GraduationCap,
  Award,
  CreditCard,
  UserCheck,
  Wallet,
  Plus,
  Trash2,
  ArrowDownCircle,
  ArrowUpCircle,
} from 'lucide-react';

export default function LaporanPage() {
  const { selectedYearId, selectedYearName } = useApp();

  const [activeTab, setActiveTab] = useState<'du' | 'formulir'>('du');
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Formulir Finance States
  const [formSummary, setFormSummary] = useState<any>(null);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [loadingFormFinance, setLoadingFormFinance] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [filterSumberDana, setFilterSumberDana] = useState('ALL');
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [savingExpense, setSavingExpense] = useState(false);
  const [expenseForm, setExpenseForm] = useState({
    date: new Date().toISOString().split('T')[0],
    description: '',
    category: 'Operasional PPDB',
    amount: '',
    paymentMethod: 'Cash',
    receiptUrl: '',
  });

  // Filters
  const [jenjang, setJenjang] = useState('');
  const [gelombang, setGelombang] = useState('');
  const [jenisKelamin, setJenisKelamin] = useState('');
  const [statusRekening, setStatusRekening] = useState('');
  const [statusDaftarUlang, setStatusDaftarUlang] = useState('');
  const [hasRekomendasi, setHasRekomendasi] = useState('');

  const fetchLaporanData = async () => {
    if (!selectedYearId) return;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.append('academicYearId', selectedYearId);
      params.append('status', 'ACTIVE');
      if (jenjang) params.append('jenjang', jenjang);
      if (gelombang) params.append('gelombang', gelombang);
      if (jenisKelamin) params.append('jenisKelamin', jenisKelamin);
      if (statusRekening) params.append('statusRekening', statusRekening);
      if (statusDaftarUlang) params.append('statusDaftarUlang', statusDaftarUlang);
      if (hasRekomendasi) params.append('hasRekomendasi', hasRekomendasi);

      const res = await fetch(`/api/students?${params.toString()}`);
      const json = await res.json();
      if (json.success) {
        setStudents(json.data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLaporanData();
  }, [
    selectedYearId,
    jenjang,
    gelombang,
    jenisKelamin,
    statusRekening,
    statusDaftarUlang,
    hasRekomendasi,
  ]);

  const fetchFormulirFinance = async () => {
    if (!selectedYearId) return;
    setLoadingFormFinance(true);
    try {
      const params = new URLSearchParams();
      params.append('academicYearId', selectedYearId);
      if (startDate) params.append('startDate', startDate);
      if (endDate) params.append('endDate', endDate);
      if (filterSumberDana && filterSumberDana !== 'ALL') {
        params.append('paymentMethod', filterSumberDana);
      }
      const res = await fetch(`/api/expenses?${params.toString()}`);
      const json = await res.json();
      if (json.success) {
        setFormSummary(json.summary);
        setExpenses(json.data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingFormFinance(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'formulir') {
      fetchFormulirFinance();
    }
  }, [activeTab, selectedYearId, startDate, endDate, filterSumberDana]);

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedYearId) return;
    setSavingExpense(true);
    try {
      const res = await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          academicYearId: selectedYearId,
          ...expenseForm,
          amount: Number(expenseForm.amount) || 0,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setShowExpenseModal(false);
        setExpenseForm({
          date: new Date().toISOString().split('T')[0],
          description: '',
          category: 'Operasional PPDB',
          amount: '',
          paymentMethod: 'Cash',
          receiptUrl: '',
        });
        fetchFormulirFinance();
      } else {
        alert(json.error || 'Gagal menyimpan pengeluaran');
      }
    } catch (err) {
      alert('Terjadi kesalahan jaringan');
    } finally {
      setSavingExpense(false);
    }
  };

  const handleDeleteExpense = async (id: string) => {
    if (!confirm('Hapus catatan pengeluaran ini?')) return;
    try {
      const res = await fetch(`/api/expenses?id=${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (json.success) fetchFormulirFinance();
    } catch (err) {
      alert('Gagal menghapus pengeluaran');
    }
  };

  const handleExportFormulirExcel = () => {
    const rows = expenses.map((ex, i) => ({
      No: i + 1,
      Tanggal: formatDate(ex.date),
      Kategori: ex.category,
      Keterangan: ex.description,
      'Sumber Dana': ex.paymentMethod || 'Cash',
      Nominal: ex.amount,
      'Bukti Transaksi': ex.receiptUrl || '-',
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Keuangan Formulir');
    XLSX.writeFile(wb, `Laporan_Keuangan_Formulir_${selectedYearName.replace('/', '-')}.xlsx`);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleExportExcel = () => {
    const headers = [
      'No',
      'Nama Santri Baru',
      'NIS / No Induk',
      'NIK',
      'NISN',
      'Jenjang',
      'Gelombang',
      'Jenis Kelamin',
      'Tempat Lahir',
      'Tanggal Lahir',
      'No HP / WhatsApp',
      'Alamat Siswa',
      'Asal Sekolah',
      'Nama Ayah',
      'Nama Ibu',
      'Tarif Formulir (Rp)',
      'Status Formulir',
      'Metode Formulir',
      'Status Rekening',
      'Nomor Rekening',
      'Status Daftar Ulang',
      'Nominal Daftar Ulang (Rp)',
      'Metode DU',
      'Pemberi Rekomendasi',
      'Kategori Rekomendasi',
    ];

    const rows = students.map((s, idx) => [
      idx + 1,
      s.namaLengkap,
      s.noInduk || '',
      s.nik || '',
      s.nisn || '',
      s.jenjang,
      s.gelombang,
      s.jenisKelamin || '',
      s.tempatLahir || '',
      s.tanggalLahir || '',
      s.noHp || '',
      s.alamat || '',
      s.asalSekolah || '',
      s.namaAyah || '',
      s.namaIbu || '',
      s.formPayment?.nominalAktual || 0,
      s.formPayment?.status || 'Lunas',
      s.formPayment?.metodePembayaran || 'Transfer',
      s.bankAccount?.status || 'Belum dibuat',
      s.bankAccount?.accountNumber || '',
      s.reRegistration?.status || 'Belum',
      s.reRegistration?.amount || 0,
      s.reRegistration?.paymentMethod || '',
      s.recommendation?.recommenderName || '',
      s.recommendation?.recommenderCategory || '',
    ]);

    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Rekap_PPDB');
    XLSX.writeFile(wb, `Laporan_PPDB_Lengkap_${selectedYearName.replace('/', '-')}.xlsx`);
  };

  // Aggregates of the filtered data
  const totalFormulir = students.reduce((acc, s) => acc + (s.formPayment?.nominalAktual || 0), 0);
  const totalFormulirCash = students.filter(s => s.formPayment?.metodePembayaran?.toLowerCase() === 'cash' && s.formPayment?.status === 'Lunas').reduce((acc, s) => acc + (s.formPayment?.nominalAktual || 0), 0);
  const totalFormulirTransfer = students.filter(s => s.formPayment?.metodePembayaran?.toLowerCase() !== 'cash' && s.formPayment?.status === 'Lunas').reduce((acc, s) => acc + (s.formPayment?.nominalAktual || 0), 0);
  const totalDU = students.reduce((acc, s) => acc + (s.reRegistration?.amount || 0), 0);
  const countDU = students.filter((s) => s.reRegistration?.status === 'Sudah').length;
  const countRek = students.filter((s) => s.bankAccount?.status === 'Sudah dibuat').length;

  return (
    <div className="space-y-5 print-container">
      <PrintHeader
        title="Laporan & Rekapitulasi Data PPDB"
        subtitle={`Filter: ${jenjang || 'Semua Jenjang'} • ${gelombang || 'Semua Gelombang'} • Total ${students.length} Santri`}
      />

      {/* Header */}
      <div className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Laporan PPDB Terpadu
            </h1>
            <span className="bg-emerald-100 text-emerald-800 text-xs px-2.5 py-0.5 rounded-full font-bold">
              {selectedYearName}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Rekapitulasi resmi PPDB dengan filter custom, export Excel, dan cetak print ber-kop surat yayasan.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={activeTab === 'du' ? handleExportExcel : handleExportFormulirExcel}
            disabled={activeTab === 'du' ? students.length === 0 : expenses.length === 0}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-sm transition flex items-center gap-1.5 disabled:opacity-50"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Export Excel</span>
          </button>
          <button
            onClick={handlePrint}
            className="px-4 py-2 border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold shadow-sm transition flex items-center gap-1.5"
          >
            <Printer className="w-4 h-4 text-slate-600" />
            <span>Print / Simpan PDF</span>
          </button>
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="flex gap-2 bg-slate-100 p-1.5 rounded-2xl w-fit no-print">
        <button
          onClick={() => setActiveTab('du')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
            activeTab === 'du' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-600 hover:text-slate-800'
          }`}
        >
          Laporan PPDB & Daftar Ulang (DU)
        </button>
        <button
          onClick={() => setActiveTab('formulir')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
            activeTab === 'formulir' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-600 hover:text-slate-800'
          }`}
        >
          <Wallet className="w-3.5 h-3.5" />
          <span>Laporan Keuangan Formulir</span>
        </button>
      </div>

      {activeTab === 'du' ? (
        <>

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm no-print space-y-2">
        <div className="text-xs font-bold text-slate-700">Filter Laporan:</div>
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs">
          <select
            value={jenjang}
            onChange={(e) => setJenjang(e.target.value)}
            className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-700 font-medium"
          >
            <option value="">Semua Jenjang</option>
            <option value="TK">TK IT</option>
            <option value="SD">SD IT</option>
            <option value="SMP">SMP IT</option>
            <option value="SMA">SMA IT</option>
          </select>

          <select
            value={gelombang}
            onChange={(e) => setGelombang(e.target.value)}
            className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-700 font-medium"
          >
            <option value="">Semua Gelombang</option>
            <option value="Gelombang 1">Gelombang 1</option>
            <option value="Gelombang 2">Gelombang 2</option>
          </select>

          <select
            value={jenisKelamin}
            onChange={(e) => setJenisKelamin(e.target.value)}
            className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-700 font-medium"
          >
            <option value="">Semua Gender</option>
            <option value="L">Laki-laki (L)</option>
            <option value="P">Perempuan (P)</option>
          </select>

          <select
            value={statusRekening}
            onChange={(e) => setStatusRekening(e.target.value)}
            className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-700 font-medium"
          >
            <option value="">Status Rekening</option>
            <option value="Sudah dibuat">Sudah Dibuat</option>
            <option value="Belum dibuat">Belum Dibuat</option>
          </select>

          <select
            value={statusDaftarUlang}
            onChange={(e) => setStatusDaftarUlang(e.target.value)}
            className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-700 font-medium"
          >
            <option value="">Status DU</option>
            <option value="Sudah">Sudah DU</option>
            <option value="Belum">Belum DU</option>
            <option value="Batal Masuk">Batal Masuk</option>
          </select>

          <select
            value={hasRekomendasi}
            onChange={(e) => setHasRekomendasi(e.target.value)}
            className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-700 font-medium"
          >
            <option value="">Rekomendasi</option>
            <option value="true">Ada Rekomendasi</option>
            <option value="false">Tanpa Rekomendasi</option>
          </select>
        </div>
      </div>

      {/* Report Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-sm">
          <span className="text-[11px] text-slate-400 font-medium">Santri Sesuai Filter</span>
          <div className="font-extrabold text-lg text-slate-900 mt-0.5">{students.length} Orang</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-sm">
          <span className="text-[11px] text-slate-400 font-medium">Pemasukan Formulir</span>
          <div className="font-extrabold text-lg text-emerald-700 mt-0.5">
            {formatCurrency(totalFormulir)}
          </div>
          <div className="text-[10px] text-slate-500 flex items-center gap-1.5 mt-0.5">
            <span className="text-blue-700 font-semibold">Trf: {formatCurrency(totalFormulirTransfer)}</span>
            <span>•</span>
            <span className="text-emerald-700 font-semibold">Cash: {formatCurrency(totalFormulirCash)}</span>
          </div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-sm">
          <span className="text-[11px] text-slate-400 font-medium">Rekening Siap</span>
          <div className="font-extrabold text-lg text-purple-700 mt-0.5">
            {countRek} / {students.length}
          </div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-sm">
          <span className="text-[11px] text-slate-400 font-medium">Sudah Daftar Ulang</span>
          <div className="font-extrabold text-lg text-emerald-700 mt-0.5">
            {countDU} / {students.length}
          </div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-sm col-span-2 sm:col-span-1">
          <span className="text-[11px] text-slate-400 font-medium">Total Penerimaan DU</span>
          <div className="font-extrabold text-lg text-emerald-800 mt-0.5">
            {formatCurrency(totalDU)}
          </div>
        </div>
      </div>

      {/* Main Report Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-400">
            <RefreshCw className="w-6 h-6 animate-spin text-emerald-600 mx-auto mb-2" />
            <span className="text-xs">Menyiapkan laporan...</span>
          </div>
        ) : students.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            <FileSpreadsheet className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="font-semibold text-slate-700 text-sm">Tidak ada data untuk filter ini</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 text-slate-700 border-b border-slate-300">
                <tr>
                  <th className="py-2.5 px-2.5 font-bold">No</th>
                  <th className="py-2.5 px-2.5 font-bold">Nama Santri</th>
                  <th className="py-2.5 px-2.5 font-bold">Jenjang</th>
                  <th className="py-2.5 px-2.5 font-bold">NIS</th>
                  <th className="py-2.5 px-2.5 font-bold">L/P</th>
                  <th className="py-2.5 px-2.5 font-bold">Formulir</th>
                  <th className="py-2.5 px-2.5 font-bold">Rekening Bank</th>
                  <th className="py-2.5 px-2.5 font-bold">Daftar Ulang</th>
                  <th className="py-2.5 px-2.5 font-bold">Rekomendasi</th>
                  <th className="py-2.5 px-2.5 font-bold">No WhatsApp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-sans">
                {students.map((s, idx) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="py-2 px-2.5 text-slate-400 font-mono text-[11px]">{idx + 1}</td>
                    <td className="py-2 px-2.5 font-semibold text-slate-900">{s.namaLengkap}</td>
                    <td className="py-2 px-2.5 font-bold text-slate-700">{s.jenjang}</td>
                    <td className="py-2 px-2.5 font-mono text-slate-600">{s.noInduk || '-'}</td>
                    <td className="py-2 px-2.5 text-slate-700">{s.jenisKelamin || '-'}</td>
                    <td className="py-2 px-2.5 font-mono">
                      <div>{formatCurrency(s.formPayment?.nominalAktual || 0)}</div>
                      <div className="text-[10px] font-sans">
                        {s.formPayment?.metodePembayaran?.toLowerCase() === 'cash' ? (
                          <span className="text-emerald-700 font-bold">Cash</span>
                        ) : (
                          <span className="text-blue-700 font-bold">Transfer</span>
                        )}
                      </div>
                    </td>
                    <td className="py-2 px-2.5 font-mono">
                      {s.bankAccount?.status === 'Sudah dibuat' ? (
                        <span className="text-purple-700 font-semibold">
                          {s.bankAccount.accountNumber || 'Sudah'}
                        </span>
                      ) : (
                        <span className="text-slate-400">Belum</span>
                      )}
                    </td>
                    <td className="py-2 px-2.5">
                      {s.reRegistration?.status === 'Sudah' ? (
                        <div className="font-semibold text-emerald-700">
                          Sudah ({formatCurrency(s.reRegistration.amount)})
                        </div>
                      ) : s.reRegistration?.status === 'Batal Masuk' ? (
                        <span className="text-rose-600">Batal</span>
                      ) : (
                        <span className="text-amber-600">Belum</span>
                      )}
                    </td>
                    <td className="py-2 px-2.5 text-slate-700">
                      {s.recommendation?.recommenderName || '-'}
                    </td>
                    <td className="py-2 px-2.5 font-mono text-slate-600">{s.noHp || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Print Signatures */}
        <div className="print-only mt-10 pt-4 grid grid-cols-2 text-center text-xs">
          <div>
            <p>Mengetahui,</p>
            <p className="font-bold mt-1">Pimpinan Pondok Pesantren</p>
            <div className="h-16" />
            <p className="font-bold underline">Ust. Ahmad / Pimpinan</p>
          </div>
          <div>
            <p>Tangerang Selatan, {formatDate(new Date())}</p>
            <p className="font-bold mt-1">Ketua Panitia PPDB</p>
            <div className="h-16" />
            <p className="font-bold underline">Panitia PPDB Al-Qur&apos;aniyyah</p>
          </div>
        </div>
      </div>
        </>
      ) : (
        <div className="space-y-4">
          {/* Dashboard Saldo Keuangan Formulir */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                <span>Pemasukan Formulir</span>
                <ArrowDownCircle className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-xl font-bold text-emerald-700 mt-1">
                {formatCurrency(formSummary?.totalIncomeForm || 0)}
              </p>
              <div className="mt-2 pt-2 border-t border-slate-100 flex justify-between text-[11px] text-slate-600">
                <span>Transfer: <b>{formatCurrency(formSummary?.totalIncomeFormTransfer || 0)}</b></span>
                <span>Cash: <b>{formatCurrency(formSummary?.totalIncomeFormCash || 0)}</b></span>
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                <span>Pengeluaran Formulir</span>
                <ArrowUpCircle className="w-4 h-4 text-rose-600" />
              </div>
              <p className="text-xl font-bold text-rose-600 mt-1">
                {formatCurrency(formSummary?.totalManualExpenses || 0)}
              </p>
              <div className="mt-2 pt-2 border-t border-slate-100 flex justify-between text-[11px] text-slate-600">
                <span>Transfer: <b>{formatCurrency(formSummary?.totalExpenseFormTransfer || 0)}</b></span>
                <span>Cash: <b>{formatCurrency(formSummary?.totalExpenseFormCash || 0)}</b></span>
              </div>
            </div>

            <div className="bg-emerald-50 p-4 rounded-2xl border border-emerald-200 shadow-sm">
              <div className="flex items-center justify-between text-xs text-emerald-800 font-semibold">
                <span>Total Saldo Akhir Formulir</span>
                <Wallet className="w-4 h-4 text-emerald-700" />
              </div>
              <p className="text-xl font-bold text-emerald-800 mt-1">
                {formatCurrency(formSummary?.saldoFormTotal || 0)}
              </p>
              <div className="mt-2 pt-2 border-t border-emerald-200/70 flex justify-between text-[11px] text-emerald-800">
                <span>Saldo Transfer: <b>{formatCurrency(formSummary?.saldoFormTransfer || 0)}</b></span>
                <span>Saldo Cash: <b>{formatCurrency(formSummary?.saldoFormCash || 0)}</b></span>
              </div>
            </div>
          </div>

          {/* Filter & Tambah Pengeluaran */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap items-end justify-between gap-3 no-print">
            <div className="flex flex-wrap items-end gap-2 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Dari Tanggal</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Sampai Tanggal</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Sumber Dana</label>
                <select
                  value={filterSumberDana}
                  onChange={(e) => setFilterSumberDana(e.target.value)}
                  className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl"
                >
                  <option value="ALL">Semua Sumber Dana</option>
                  <option value="Transfer">Transfer</option>
                  <option value="Cash">Cash</option>
                </select>
              </div>
            </div>

            <button
              onClick={() => setShowExpenseModal(true)}
              className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold shadow-sm transition flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Catat Pengeluaran Formulir</span>
            </button>
          </div>

          {/* Riwayat Pengeluaran Formulir */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex justify-between items-center">
              <h3 className="text-sm font-bold text-slate-800">Riwayat Pengeluaran Uang Formulir</h3>
              <span className="text-xs text-slate-500">{expenses.length} transaksi</span>
            </div>
            {loadingFormFinance ? (
              <div className="p-8 text-center text-xs text-slate-400">Memuat data...</div>
            ) : expenses.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">Belum ada catatan pengeluaran pada periode ini.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                      <th className="py-2.5 px-3">Tanggal</th>
                      <th className="py-2.5 px-3">Keterangan</th>
                      <th className="py-2.5 px-3">Kategori</th>
                      <th className="py-2.5 px-3">Sumber Dana</th>
                      <th className="py-2.5 px-3 text-right">Nominal</th>
                      <th className="py-2.5 px-3">Bukti</th>
                      <th className="py-2.5 px-3 text-center no-print">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {expenses.map((ex) => (
                      <tr key={ex.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 whitespace-nowrap">{formatDate(ex.date)}</td>
                        <td className="py-2.5 px-3 font-medium text-slate-800">{ex.description}</td>
                        <td className="py-2.5 px-3 text-slate-600">{ex.category}</td>
                        <td className="py-2.5 px-3">
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            (ex.paymentMethod || 'Cash') === 'Transfer'
                              ? 'bg-blue-50 text-blue-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}>
                            {ex.paymentMethod || 'Cash'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-rose-600">
                          {formatCurrency(ex.amount)}
                        </td>
                        <td className="py-2.5 px-3 text-slate-500">{ex.receiptUrl || '-'}</td>
                        <td className="py-2.5 px-3 text-center no-print">
                          <button
                            onClick={() => handleDeleteExpense(ex.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 transition"
                            title="Hapus"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Modal Tambah Pengeluaran */}
          {showExpenseModal && (
            <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 no-print">
              <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl">
                <h3 className="text-sm font-bold text-slate-800">Catat Pengeluaran Uang Formulir</h3>
                <form onSubmit={handleSaveExpense} className="space-y-3 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Tanggal Transaksi</label>
                    <input
                      type="date"
                      required
                      value={expenseForm.date}
                      onChange={(e) => setExpenseForm({ ...expenseForm, date: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Keterangan Pengeluaran</label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: Cetak brosur & spanduk PPDB"
                      value={expenseForm.description}
                      onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">Kategori</label>
                      <select
                        value={expenseForm.category}
                        onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                      >
                        <option value="Operasional PPDB">Operasional PPDB</option>
                        <option value="Konsumsi/Penguji">Konsumsi/Penguji</option>
                        <option value="Apresiasi Rekomendasi">Apresiasi Rekomendasi</option>
                        <option value="Pengeluaran Yayasan">Pengeluaran Yayasan</option>
                        <option value="Lainnya">Lainnya</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">Sumber Dana</label>
                      <select
                        value={expenseForm.paymentMethod}
                        onChange={(e) => setExpenseForm({ ...expenseForm, paymentMethod: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                      >
                        <option value="Cash">Cash</option>
                        <option value="Transfer">Transfer</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Nominal (Rp)</label>
                    <input
                      type="number"
                      required
                      min="1"
                      placeholder="150000"
                      value={expenseForm.amount}
                      onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Bukti Transaksi / Referensi (Opsional)</label>
                    <input
                      type="text"
                      placeholder="No. kwitansi / link bukti transfer"
                      value={expenseForm.receiptUrl}
                      onChange={(e) => setExpenseForm({ ...expenseForm, receiptUrl: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowExpenseModal(false)}
                      className="px-4 py-2 border border-slate-200 rounded-xl font-semibold text-slate-600"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={savingExpense}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold disabled:opacity-50"
                    >
                      {savingExpense ? 'Menyimpan...' : 'Simpan Pengeluaran'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
