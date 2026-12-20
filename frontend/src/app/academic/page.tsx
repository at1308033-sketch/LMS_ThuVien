'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, Plus, Upload } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { useToast } from '@/context/ToastContext';
import { api, getErrorMessage } from '@/services/api';
import type {
  AcademicYearRecord,
  SchoolClassRecord,
  StudentRecord,
  TeacherRecord,
} from '@/types/lms';

export default function AcademicManagementPage() {
  const { showToast } = useToast();
  const [tab, setTab] = useState<'students' | 'classes' | 'years' | 'teachers'>('students');
  const [years, setYears] = useState<AcademicYearRecord[]>([]);
  const [classes, setClasses] = useState<SchoolClassRecord[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [teachers, setTeachers] = useState<TeacherRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkClassId, setBulkClassId] = useState('');
  const [bulkLines, setBulkLines] = useState(
    'Trần Minh Anh | minhanh.10a1@schoollib.vn | HS-10A1-010 | 0909111001\nLê Gia Bảo | giabao.10a1@schoollib.vn | HS-10A1-011 | 0909111002',
  );

  const [newClassYearId, setNewClassYearId] = useState('');
  const [newClassName, setNewClassName] = useState('');
  const [newClassGrade, setNewClassGrade] = useState('10');

  const [stName, setStName] = useState('');
  const [stEmail, setStEmail] = useState('');
  const [stClassId, setStClassId] = useState('');

  const [tcName, setTcName] = useState('');
  const [tcEmail, setTcEmail] = useState('');
  const [tcDept, setTcDept] = useState('');

  const [yrCode, setYrCode] = useState('');
  const [yrName, setYrName] = useState('');
  const [yrStart, setYrStart] = useState('');
  const [yrEnd, setYrEnd] = useState('');

  const loadAll = async () => {
    setLoading(true);
    try {
      const [yList, cList, sList, tList] = await Promise.all([
        api.getAcademicYears(),
        api.getClasses(),
        api.getStudents(),
        api.getTeachers(),
      ]);
      setYears(yList);
      setClasses(cList);
      setStudents(sList);
      setTeachers(tList);
      if (!bulkClassId && cList[0]) setBulkClassId(cList[0].id);
      if (!stClassId && cList[0]) setStClassId(cList[0].id);
      if (!newClassYearId && yList[0]) setNewClassYearId(yList[0].id);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleBulkImport = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const parsed = bulkLines
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [fullName, email, studentCode, guardianPhone] = line
            .split('|')
            .map((p) => p.trim());
          return {
            fullName,
            email,
            studentCode: studentCode || undefined,
            guardianPhone: guardianPhone || undefined,
          };
        });

      const res = await api.bulkImportStudents({
        schoolClassId: bulkClassId,
        students: parsed,
      });
      showToast(
        `Đã import ${res.createdCount} học sinh vào lớp ${res.schoolClass} (bỏ qua ${res.skippedEmails.length} email trùng).`,
        'success',
      );
      setShowBulkModal(false);
      await loadAll();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createStudent({
        fullName: stName,
        email: stEmail,
        schoolClassId: stClassId,
      });
      showToast('Đã tạo học sinh & thẻ thư viện mới', 'success');
      setStName('');
      setStEmail('');
      await loadAll();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createClass({
        academicYearId: newClassYearId,
        name: newClassName,
        gradeLevel: Number(newClassGrade),
      });
      showToast('Đã tạo lớp học mới', 'success');
      setNewClassName('');
      await loadAll();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleCreateYear = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createAcademicYear({
        code: yrCode,
        name: yrName,
        startDate: yrStart,
        endDate: yrEnd,
      });
      showToast('Đã thêm năm học mới', 'success');
      setYrCode('');
      setYrName('');
      await loadAll();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleActivateYear = async (id: string) => {
    try {
      await api.activateAcademicYear(id);
      showToast('Đã kích hoạt năm học hiện hành', 'success');
      await loadAll();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleCreateTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createTeacher({
        fullName: tcName,
        email: tcEmail,
        department: tcDept || undefined,
      });
      showToast('Đã tạo tài khoản Giáo viên & thẻ thư viện', 'success');
      setTcName('');
      setTcEmail('');
      setTcDept('');
      await loadAll();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const toggleStudentCard = async (s: StudentRecord) => {
    const next = s.cardStatus === 'ACTIVE' ? 'LOCKED' : 'ACTIVE';
    try {
      await api.updateStudent(s.id, { cardStatus: next });
      showToast(`Đã đổi trạng thái thẻ sang ${next}`, 'success');
      await loadAll();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <AppShell
      title="Quản lý Học vụ (Năm học, Lớp, Học sinh & Giáo viên)"
      subtitle="Quản trị viên tạo và import danh sách tài khoản theo từng lớp/năm học (không tự đăng ký công khai)"
      requiredPermissions={['academic:manage']}
      actions={
        <button
          type="button"
          onClick={() => setShowBulkModal(true)}
          className="btn-primary"
        >
          <Upload className="w-4 h-4" /> Import danh sách HS theo lớp
        </button>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'students', label: `Học sinh (${students.length})` },
            { id: 'teachers', label: `Giáo viên (${teachers.length})` },
            { id: 'classes', label: `Lớp & Khối (${classes.length})` },
            { id: 'years', label: `Năm học (${years.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as any)}
              className={`px-4 py-2 rounded-xl text-sm font-semibold border transition ${
                tab === t.id
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="card-surface p-8 text-center text-sm text-slate-500">
            Đang tải dữ liệu học vụ...
          </div>
        ) : (
          <>
            {tab === 'students' && (
              <div className="space-y-5">
                <form
                  onSubmit={handleCreateStudent}
                  className="card-surface p-4 grid md:grid-cols-4 gap-3 items-end"
                >
                  <div>
                    <label className="block text-xs font-semibold mb-1">Họ tên học sinh *</label>
                    <input
                      type="text"
                      required
                      value={stName}
                      onChange={(e) => setStName(e.target.value)}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Email trường *</label>
                    <input
                      type="email"
                      required
                      value={stEmail}
                      onChange={(e) => setStEmail(e.target.value)}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Lớp học *</label>
                    <select
                      value={stClassId}
                      onChange={(e) => setStClassId(e.target.value)}
                      className="input-field"
                    >
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          Lớp {c.name} (Khối {c.gradeLevel} - {c.academicYear.code})
                        </option>
                      ))}
                    </select>
                  </div>
                  <button type="submit" className="btn-primary justify-center">
                    <Plus className="w-4 h-4" /> Thêm 1 học sinh
                  </button>
                </form>

                <div className="card-surface overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4">Mã HS &amp; Thẻ</th>
                        <th className="py-3 px-4">Họ tên &amp; Email</th>
                        <th className="py-3 px-4">Lớp / Khối THPT</th>
                        <th className="py-3 px-4">Trạng thái thẻ</th>
                        <th className="py-3 px-4">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {students.map((s) => (
                        <tr key={s.id}>
                          <td className="py-3 px-4 font-mono text-xs">
                            <p className="font-bold">{s.studentCode}</p>
                            <p className="text-blue-700">{s.libraryCardNumber}</p>
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-semibold">{s.user.fullName}</p>
                            <p className="text-xs text-slate-500">{s.user.email}</p>
                          </td>
                          <td className="py-3 px-4">
                            <span className="text-xs font-semibold mr-2">Lớp {s.schoolClass.name}</span>
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border bg-sky-50 text-sky-700 border-sky-200">
                              Khối {s.schoolClass.gradeLevel}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <StatusBadge status={s.cardStatus} />
                          </td>
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              onClick={() => toggleStudentCard(s)}
                              className="btn-secondary !py-1.5 !px-2.5 text-xs"
                            >
                              {s.cardStatus === 'ACTIVE' ? 'Khóa thẻ' : 'Mở khóa thẻ'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'teachers' && (
              <div className="space-y-5">
                <form
                  onSubmit={handleCreateTeacher}
                  className="card-surface p-4 grid md:grid-cols-4 gap-3 items-end"
                >
                  <div>
                    <label className="block text-xs font-semibold mb-1">Họ tên giáo viên *</label>
                    <input
                      type="text"
                      required
                      value={tcName}
                      onChange={(e) => setTcName(e.target.value)}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Email *</label>
                    <input
                      type="email"
                      required
                      value={tcEmail}
                      onChange={(e) => setTcEmail(e.target.value)}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Tổ bộ môn</label>
                    <input
                      type="text"
                      value={tcDept}
                      onChange={(e) => setTcDept(e.target.value)}
                      className="input-field"
                    />
                  </div>
                  <button type="submit" className="btn-primary justify-center">
                    <Plus className="w-4 h-4" /> Thêm giáo viên
                  </button>
                </form>

                <div className="card-surface overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4">Mã GV &amp; Thẻ</th>
                        <th className="py-3 px-4">Họ tên &amp; Email</th>
                        <th className="py-3 px-4">Tổ bộ môn</th>
                        <th className="py-3 px-4">Trạng thái thẻ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {teachers.map((t) => (
                        <tr key={t.id}>
                          <td className="py-3 px-4 font-mono text-xs">
                            <p className="font-bold">{t.teacherCode}</p>
                            <p className="text-blue-700">{t.libraryCardNumber}</p>
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-semibold">{t.user.fullName}</p>
                            <p className="text-xs text-slate-500">{t.user.email}</p>
                          </td>
                          <td className="py-3 px-4 text-xs">{t.department ?? '-'}</td>
                          <td className="py-3 px-4">
                            <StatusBadge status={t.cardStatus} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'classes' && (
              <div className="space-y-5">
                <form
                  onSubmit={handleCreateClass}
                  className="card-surface p-4 grid md:grid-cols-4 gap-3 items-end"
                >
                  <div>
                    <label className="block text-xs font-semibold mb-1">Năm học</label>
                    <select
                      value={newClassYearId}
                      onChange={(e) => setNewClassYearId(e.target.value)}
                      className="input-field"
                    >
                      {years.map((y) => (
                        <option key={y.id} value={y.id}>
                          {y.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Tên lớp *</label>
                    <input
                      type="text"
                      required
                      placeholder="10A1, 11A2, 12A1..."
                      value={newClassName}
                      onChange={(e) => setNewClassName(e.target.value)}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Khối THPT (10 - 12)</label>
                    <select
                      value={newClassGrade}
                      onChange={(e) => setNewClassGrade(e.target.value)}
                      className="input-field"
                    >
                      {[10, 11, 12].map((g) => (
                        <option key={g} value={g}>
                          Khối {g} THPT
                        </option>
                      ))}
                    </select>
                  </div>
                  <button type="submit" className="btn-primary justify-center">
                    <Plus className="w-4 h-4" /> Tạo lớp mới
                  </button>
                </form>

                <div className="card-surface overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4">Lớp</th>
                        <th className="py-3 px-4">Khối THPT</th>
                        <th className="py-3 px-4">Năm học</th>
                        <th className="py-3 px-4">Sĩ số</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {classes.map((c) => (
                        <tr key={c.id}>
                          <td className="py-3 px-4 font-bold">{c.name}</td>
                          <td className="py-3 px-4">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border bg-sky-50 text-sky-700 border-sky-200">
                              Khối {c.gradeLevel} THPT
                            </span>
                          </td>
                          <td className="py-3 px-4 text-xs">{c.academicYear.name}</td>
                          <td className="py-3 px-4 text-xs font-semibold">
                            {c._count?.students ?? 0} học sinh
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'years' && (
              <div className="space-y-5">
                <form
                  onSubmit={handleCreateYear}
                  className="card-surface p-4 grid md:grid-cols-5 gap-3 items-end"
                >
                  <div>
                    <label className="block text-xs font-semibold mb-1">Mã năm học *</label>
                    <input
                      type="text"
                      required
                      placeholder="2026-2027"
                      value={yrCode}
                      onChange={(e) => setYrCode(e.target.value)}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Tên năm học *</label>
                    <input
                      type="text"
                      required
                      placeholder="Năm học 2026 - 2027"
                      value={yrName}
                      onChange={(e) => setYrName(e.target.value)}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Ngày bắt đầu *</label>
                    <input
                      type="date"
                      required
                      value={yrStart}
                      onChange={(e) => setYrStart(e.target.value)}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Ngày kết thúc *</label>
                    <input
                      type="date"
                      required
                      value={yrEnd}
                      onChange={(e) => setYrEnd(e.target.value)}
                      className="input-field"
                    />
                  </div>
                  <button type="submit" className="btn-primary justify-center">
                    Thêm năm học
                  </button>
                </form>

                <div className="card-surface overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4">Mã</th>
                        <th className="py-3 px-4">Tên năm học</th>
                        <th className="py-3 px-4">Thời gian</th>
                        <th className="py-3 px-4">Trạng thái</th>
                        <th className="py-3 px-4">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {years.map((y) => (
                        <tr key={y.id}>
                          <td className="py-3 px-4 font-mono text-xs font-bold">{y.code}</td>
                          <td className="py-3 px-4 font-medium">{y.name}</td>
                          <td className="py-3 px-4 text-xs">
                            {new Date(y.startDate).toLocaleDateString('vi-VN')} -{' '}
                            {new Date(y.endDate).toLocaleDateString('vi-VN')}
                          </td>
                          <td className="py-3 px-4">
                            <StatusBadge status={y.isActive ? 'ACTIVE' : 'INACTIVE'} />
                          </td>
                          <td className="py-3 px-4">
                            {!y.isActive && (
                              <button
                                type="button"
                                onClick={() => handleActivateYear(y.id)}
                                className="btn-secondary !py-1.5 !px-3 text-xs"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" /> Kích hoạt năm hiện hành
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {showBulkModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="card-surface w-full max-w-2xl p-6 space-y-4">
            <h2 className="font-bold text-lg">Import hàng loạt Học sinh theo Lớp</h2>
            <p className="text-xs text-slate-500">
              Mỗi dòng nhập theo mẫu: <code>Họ tên | Email | Mã HS (tùy chọn) | SĐT phụ huynh</code>. Hệ thống tự tạo tài khoản STUDENT (mật khẩu mặc định <code>123456</code>) và cấp số thẻ thư viện.
            </p>
            <form onSubmit={handleBulkImport} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Chọn lớp đích *</label>
                <select
                  value={bulkClassId}
                  onChange={(e) => setBulkClassId(e.target.value)}
                  className="input-field"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      Lớp {c.name} - Khối {c.gradeLevel} ({c.academicYear.code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Danh sách học sinh</label>
                <textarea
                  rows={6}
                  required
                  value={bulkLines}
                  onChange={(e) => setBulkLines(e.target.value)}
                  className="input-field font-mono text-xs"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowBulkModal(false)}
                  className="btn-secondary"
                >
                  Hủy
                </button>
                <button type="submit" className="btn-primary">
                  Thực hiện Import
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
