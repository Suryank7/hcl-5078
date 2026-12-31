import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import './shared/NexoraUI.css';
import './Dashboard.css';
import NexoraBrand from './shared/NexoraBrand';

// const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080';
const API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL ?? '';

function readSavedEmployee() {
  try {
    const savedEmployee = sessionStorage.getItem('hrmsEmployee');
    return savedEmployee ? JSON.parse(savedEmployee) : null;
  } catch {
    return null;
  }
}

function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getLocalTimeString(date = new Date()) {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}:${String(date.getSeconds()).padStart(2, '0')}`;
}

function formatDate(date) {
  if (!date) return '—';
  const parsedDate = new Date(`${date}T12:00:00`);
  return Number.isNaN(parsedDate.getTime())
    ? date
    : new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(parsedDate);
}

function formatTime(time) {
  if (!time) return '—';
  const [hours, minutes] = String(time).split(':').map(Number);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return time;
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(date);
}

function getInitials(name = 'Employee') {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'E';
}

function getWorkingDaysInMonth(year, month) {
  const daysInMonth = new Date(year, month, 0).getDate();
  let count = 0;
  for (let day = 1; day <= daysInMonth; day += 1) {
    const weekday = new Date(year, month - 1, day).getDay();
    if (weekday !== 0 && weekday !== 6) count += 1;
  }
  return count;
}

const CHART_COLORS = ['#3b5bfd', '#10b981', '#6366f1', '#111827', '#a3e635', '#f59e0b'];

function Dashboard() {
  const location = useLocation();
  const navigate = useNavigate();
  const [employee, setEmployee] = useState(() => location.state?.employee || readSavedEmployee());
  const [allEmployees, setAllEmployees] = useState([]);
  const [employeesLoading, setEmployeesLoading] = useState(true);
  const [attendance, setAttendance] = useState([]);
  const [attendanceLoading, setAttendanceLoading] = useState(true);
  const [monthlySummary, setMonthlySummary] = useState(null);
  const [selectedMonth, setSelectedMonth] = useState(() => new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear());

  const [attendanceAction, setAttendanceAction] = useState('');
  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [activeTab, setActiveTab] = useState('overview');
  const [empSubTab, setEmpSubTab] = useState('manage');
  const [nightMode, setNightMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [stackFilter, setStackFilter] = useState('ALL');

  // Add / Edit Employee Modal
  const [showEmpModal, setShowEmpModal] = useState(false);
  const [editingEmp, setEditingEmp] = useState(null);
  const [viewingEmp, setViewingEmp] = useState(null);
  const [empForm, setEmpForm] = useState({ empId: '', empName: '', email: '', designation: '', stack: '', password: '' });
  const [empSaving, setEmpSaving] = useState(false);

  // Payroll state
  const [salaryForm, setSalaryForm] = useState({ basicSalary: 0, hra: 0, otherAllowance: 0, pf: 0, esi: 0 });
  const [payrollHistory, setPayrollHistory] = useState([]);
  const [workingDays, setWorkingDays] = useState(() => getWorkingDaysInMonth(new Date().getFullYear(), new Date().getMonth() + 1));
  const [payrollSaving, setPayrollSaving] = useState(false);

  const employeeId = employee?.empId;

  const loadAllEmployees = useCallback(async () => {
    setEmployeesLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/v1/user/api/all`);
      if (res.ok) {
        const data = await res.json();
        setAllEmployees(Array.isArray(data) ? data : []);
      }
    } catch {
      // Keep existing list on transient error
    } finally {
      setEmployeesLoading(false);
    }
  }, []);

  const loadAttendance = useCallback(async () => {
    if (!employeeId) return;
    setAttendanceLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/v1/user/api/attendance/by-employee/${encodeURIComponent(employeeId)}`);
      if (res.ok) {
        const data = await res.json();
        setAttendance(Array.isArray(data) ? data : []);
      }
    } catch {
      setErrorMsg('Could not connect to attendance service.');
    } finally {
      setAttendanceLoading(false);
    }
  }, [employeeId]);

  const loadMonthlyAttendance = useCallback(async () => {
    if (!employeeId) return;
    try {
      const res = await fetch(
        `${API_BASE_URL}/v1/user/api/attendance/employee/${encodeURIComponent(employeeId)}/monthly?month=${selectedMonth}&year=${selectedYear}`
      );
      if (res.ok) {
        const data = await res.json();
        setMonthlySummary(data);
      }
    } catch {
      // Ignore if no monthly data yet
    }
  }, [employeeId, selectedMonth, selectedYear]);

  const loadPayrollData = useCallback(async () => {
    if (!employeeId) return;
    try {
      const [structRes, histRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/payroll/structure/${encodeURIComponent(employeeId)}`),
        fetch(`${API_BASE_URL}/api/payroll/history/${encodeURIComponent(employeeId)}`)
      ]);
      if (structRes.ok) {
        const s = await structRes.json();
        setSalaryForm({
          basicSalary: s.basicSalary ?? 0,
          hra: s.hra ?? 0,
          otherAllowance: s.otherAllowance ?? 0,
          pf: s.pf ?? 0,
          esi: s.esi ?? 0
        });
      }
      if (histRes.ok) {
        const h = await histRes.json();
        setPayrollHistory(Array.isArray(h) ? h : []);
      }
    } catch {
      // Ignore if salary structure not yet created
    }
  }, [employeeId]);

  useEffect(() => {
    if (!employeeId) {
      navigate('/Login', { replace: true });
      return;
    }
    loadAllEmployees();
    loadAttendance();
    loadMonthlyAttendance();
    loadPayrollData();
  }, [employeeId, loadAllEmployees, loadAttendance, loadMonthlyAttendance, loadPayrollData, navigate]);

  useEffect(() => {
    setWorkingDays(getWorkingDaysInMonth(selectedYear, selectedMonth));
  }, [selectedMonth, selectedYear]);

  const handleMarkAttendance = async (actionType) => {
    setAttendanceAction(actionType);
    setErrorMsg('');
    setNotice('');
    try {
      const now = new Date();
      const payload = {
        employee: { empId: employeeId },
        ...(actionType === 'checkin'
          ? { inTime: getLocalTimeString(now), comment: 'Present' }
          : { outTime: getLocalTimeString(now) })
      };
      const res = await fetch(`${API_BASE_URL}/v1/user/api/attendance/markattendance`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const message = await res.text();
      if (!res.ok) {
        throw new Error(message || 'Failed to mark attendance');
      }
      if (!/successfully|updated/i.test(message)) {
        throw new Error(message || 'Failed to mark attendance');
      }
      setNotice(actionType === 'checkin' ? 'Checked in successfully!' : 'Checked out successfully!');
      await Promise.all([loadAttendance(), loadMonthlyAttendance()]);
    } catch (err) {
      setErrorMsg(err.message || 'Could not mark attendance.');
    } finally {
      setAttendanceAction('');
    }
  };

  const openAddModal = () => {
    setEditingEmp(null);
    setEmpForm({ empId: '', empName: '', email: '', designation: '', stack: '', password: '' });
    setShowEmpModal(true);
  };

  const openEditModal = (emp) => {
    if (!emp || emp.empId !== employeeId) return;
    setEditingEmp(emp);
    setEmpForm({
      empId: emp.empId,
      empName: emp.empName || '',
      email: emp.email || '',
      designation: emp.designation || '',
      stack: emp.stack || '',
      password: ''
    });
    setShowEmpModal(true);
  };

  const handleSaveEmployee = async (e) => {
    e.preventDefault();
    setEmpSaving(true);
    setErrorMsg('');
    setNotice('');
    try {
      if (editingEmp) {
        if (editingEmp.empId !== employeeId) {
          throw new Error('You can update only your own profile.');
        }
        const res = await fetch(`${API_BASE_URL}/v1/user/api/updatebyid/${encodeURIComponent(editingEmp.empId)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            empId: editingEmp.empId,
            empName: empForm.empName,
            email: empForm.email,
            designation: empForm.designation,
            stack: empForm.stack
          })
        });
        if (!res.ok) throw new Error('Failed to update employee');
        setNotice(`Updated ${empForm.empName} successfully.`);
        if (editingEmp.empId === employeeId) {
          const updated = { ...employee, empName: empForm.empName, email: empForm.email, designation: empForm.designation, stack: empForm.stack };
          setEmployee(updated);
          sessionStorage.setItem('hrmsEmployee', JSON.stringify(updated));
        }
      } else {
        const res = await fetch(`${API_BASE_URL}/v1/user/api/addemp`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            empId: Number(empForm.empId),
            empName: empForm.empName,
            email: empForm.email,
            designation: empForm.designation,
            stack: empForm.stack,
            password: empForm.password
          })
        });
        if (!res.ok) {
          const txt = await res.text();
          throw new Error(txt || 'Failed to add employee');
        }
        setNotice(`Added ${empForm.empName} successfully.`);
      }
      setShowEmpModal(false);
      await loadAllEmployees();
    } catch (err) {
      setErrorMsg(err.message || 'Could not save employee.');
    } finally {
      setEmpSaving(false);
    }
  };

  const handleSaveStructure = async (e) => {
    e.preventDefault();
    setPayrollSaving(true);
    setErrorMsg('');
    setNotice('');
    try {
      const res = await fetch(`${API_BASE_URL}/api/payroll/structure`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          employeeId,
          basicSalary: Number(salaryForm.basicSalary),
          hra: Number(salaryForm.hra),
          otherAllowance: Number(salaryForm.otherAllowance),
          pf: Number(salaryForm.pf),
          esi: Number(salaryForm.esi)
        })
      });
      if (!res.ok) throw new Error('Failed to save salary structure');
      setNotice('Salary structure saved!');
      await loadPayrollData();
    } catch (err) {
      setErrorMsg(err.message || 'Could not save salary structure.');
    } finally {
      setPayrollSaving(false);
    }
  };

  const handleCalculatePayroll = async () => {
    setPayrollSaving(true);
    setErrorMsg('');
    setNotice('');
    try {
      await fetch(`${API_BASE_URL}/api/payroll/structure`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          employeeId,
          basicSalary: Number(salaryForm.basicSalary),
          hra: Number(salaryForm.hra),
          otherAllowance: Number(salaryForm.otherAllowance),
          pf: Number(salaryForm.pf),
          esi: Number(salaryForm.esi)
        })
      });
      const res = await fetch(
        `${API_BASE_URL}/api/payroll/calculate-from-attendance?employeeId=${encodeURIComponent(employeeId)}&month=${selectedMonth}&year=${selectedYear}&totalWorkingDays=${workingDays}`,
        { method: 'POST' }
      );
      if (!res.ok) throw new Error('Failed to calculate payroll');
      setNotice('Payroll calculated from attendance!');
      await loadPayrollData();
    } catch (err) {
      setErrorMsg(err.message || 'Could not calculate payroll.');
    } finally {
      setPayrollSaving(false);
    }
  };

  const handleSignOut = () => {
    sessionStorage.removeItem('hrmsEmployee');
    navigate('/Login', { replace: true });
  };

  const employeeName = employee?.empName || 'Employee';
  const initials = getInitials(employeeName);
  const today = getLocalDateString();
  const todayAttendance = attendance.find((r) => r.attendancedate === today);

  // Derived analytics from live backend data
  const stackGroups = useMemo(() => {
    const map = {};
    allEmployees.forEach((emp) => {
      const key = (emp.stack || 'General').trim();
      if (!map[key]) map[key] = [];
      map[key].push(emp);
    });
    return Object.entries(map).map(([name, members], idx) => ({
      name,
      count: members.length,
      members,
      color: CHART_COLORS[idx % CHART_COLORS.length]
    }));
  }, [allEmployees]);

  const maxStackCount = useMemo(
    () => Math.max(1, ...stackGroups.map((g) => g.count)),
    [stackGroups]
  );

  const filteredEmployees = useMemo(() => {
    return allEmployees.filter((emp) => {
      const matchesStack = stackFilter === 'ALL' || (emp.stack || 'General') === stackFilter;
      const q = searchQuery.toLowerCase();
      const matchesQuery =
        !q ||
        String(emp.empName || '').toLowerCase().includes(q) ||
        String(emp.designation || '').toLowerCase().includes(q) ||
        String(emp.stack || '').toLowerCase().includes(q) ||
        String(emp.empId || '').includes(q);
      return matchesStack && matchesQuery;
    });
  }, [allEmployees, searchQuery, stackFilter]);

  const weekActivity = useMemo(() => {
    const todayDate = new Date();
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(todayDate);
      d.setDate(todayDate.getDate() - (6 - i));
      const key = getLocalDateString(d);
      const rec = attendance.find((r) => r.attendancedate === key);
      return {
        key,
        dayName: new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(d),
        dayNum: d.getDate(),
        isToday: key === today,
        present: Boolean(rec)
      };
    });
  }, [attendance, today]);

  const presentCount = monthlySummary?.presentDays ?? attendance.length;
  const totalTrackedDays = new Date(selectedYear, selectedMonth, 0).getDate();
  const attendanceRate = Math.min(100, Math.round((presentCount / Math.max(1, totalTrackedDays)) * 100));

  return (
    <div className={`hrms-shell ${nightMode ? 'hrms-dark' : ''}`}>
      {/* Left Sidebar (Image 1 & 2) */}
      <aside className="hrms-sidebar">
        <div className="hrms-brand-wrap">
          <NexoraBrand />
        </div>

        <nav className="hrms-nav">
          <span className="hrms-nav-label">MAIN MENU</span>
          {[
            { id: 'overview', label: 'Dashboard', icon: '⊞' },
            { id: 'execOverview', label: 'Overview', icon: '◈' },
            { id: 'attendance', label: 'Attendance', icon: '◷' },
            { id: 'employees', label: 'Employees', icon: '⚇' },
            { id: 'payroll', label: 'Payroll', icon: '▤' }
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              className={`hrms-nav-item ${activeTab === item.id ? 'active' : ''}`}
              onClick={() => setActiveTab(item.id)}
            >
              <span className="hrms-nav-icon">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="hrms-sidebar-footer">
          <button type="button" className="hrms-nav-item" onClick={() => setNightMode((v) => !v)}>
            <span className="hrms-nav-icon">{nightMode ? '☀' : '☾'}</span>
            <span>{nightMode ? 'Light Mode' : 'Night Mode'}</span>
          </button>
          <button type="button" className="hrms-nav-item hrms-logout" onClick={handleSignOut}>
            <span className="hrms-nav-icon">↪</span>
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="hrms-main">
        {/* Top Bar (Image 1 & 3) */}
        <header className="hrms-topbar">
          <div className="hrms-search-box">
            <span className="hrms-search-icon">⌕</span>
            <input
              type="text"
              placeholder="Search employees, stack, or ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="hrms-topbar-actions">
            <button
              type="button"
              className="hrms-btn hrms-btn-outline"
              disabled={Boolean(attendanceAction)}
              onClick={() => handleMarkAttendance(todayAttendance?.inTime && !todayAttendance?.outTime ? 'checkout' : 'checkin')}
            >
              {attendanceAction
                ? 'Saving...'
                : todayAttendance?.inTime && !todayAttendance?.outTime
                ? 'Check Out'
                : 'Check In'}
            </button>
            <button type="button" className="hrms-btn hrms-btn-primary" onClick={openAddModal}>
              + Add Employee
            </button>
            <div className="hrms-user-pill" onClick={() => openEditModal(employee)} title="Edit Profile">
              <div className="hrms-avatar">{initials}</div>
              <div className="hrms-user-meta">
                <strong>{employeeName}</strong>
                <span>{employee?.designation || 'Employee'}</span>
              </div>
            </div>
          </div>
        </header>

        {notice && <div className="hrms-alert hrms-alert-success">{notice}</div>}
        {errorMsg && <div className="hrms-alert hrms-alert-error">{errorMsg}</div>}

        {/* OVERVIEW TAB */}
        {activeTab === 'overview' && (
          <div className="hrms-content-grid">
            <div className="hrms-center-col">
              <div className="hrms-greeting">
                <h1>Hello {employeeName},</h1>
              </div>

              {/* 4 KPI Cards (Image 1 & 3) */}
              <div className="hrms-kpi-grid">
                <div className="hrms-card hrms-kpi">
                  <span className="hrms-kpi-label">Total Employees</span>
                  <div className="hrms-kpi-row">
                    <strong>{employeesLoading ? '...' : allEmployees.length}</strong>
                    <span className="hrms-badge hrms-badge-green">Live</span>
                  </div>
                </div>
                <div className="hrms-card hrms-kpi">
                  <span className="hrms-kpi-label">Attendance Rate</span>
                  <div className="hrms-kpi-row">
                    <strong>{attendanceRate}%</strong>
                    <span className="hrms-badge hrms-badge-blue">Monthly</span>
                  </div>
                </div>
                <div className="hrms-card hrms-kpi">
                  <span className="hrms-kpi-label">Present Days</span>
                  <div className="hrms-kpi-row">
                    <strong>{presentCount}</strong>
                    <span className="hrms-badge hrms-badge-green">Active</span>
                  </div>
                </div>
                <div className="hrms-card hrms-kpi">
                  <span className="hrms-kpi-label">Today&apos;s Status</span>
                  <div className="hrms-kpi-row">
                    <strong className="hrms-kpi-sm">
                      {todayAttendance?.outTime
                        ? 'Checked Out'
                        : todayAttendance?.inTime
                        ? 'Checked In'
                        : 'Not Marked'}
                    </strong>
                    <span className="hrms-badge hrms-badge-blue">
                      {todayAttendance?.inTime ? formatTime(todayAttendance.inTime) : 'Today'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Charts Row (Image 3 Pill Bar Chart + Image 1 Department Breakdown) */}
              <div className="hrms-charts-row">
                <div className="hrms-card">
                  <div className="hrms-card-head">
                    <div>
                      <h3>Understand Your Workforce</h3>
                      <p>Team members by stack / department</p>
                    </div>
                  </div>
                  <div className="hrms-pill-chart">
                    {stackGroups.length === 0 ? (
                      <p className="hrms-muted">No employee data yet.</p>
                    ) : (
                      stackGroups.slice(0, 6).map((g, idx) => (
                        <div key={g.name} className="hrms-pill-col">
                          <span className="hrms-pill-val">{g.count}</span>
                          <div className="hrms-pill-track">
                            <div
                              className="hrms-pill-fill"
                              style={{
                                height: `${Math.max(18, Math.round((g.count / maxStackCount) * 100))}%`,
                                background: g.color
                              }}
                            />
                          </div>
                          <span className="hrms-pill-label" title={g.name}>
                            {g.name.length > 10 ? `${g.name.slice(0, 10)}…` : g.name}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="hrms-card">
                  <div className="hrms-card-head">
                    <div>
                      <h3>Department Split</h3>
                      <p>Active stacks across organization</p>
                    </div>
                  </div>
                  <div className="hrms-donut-wrap">
                    <svg viewBox="0 0 120 120" className="hrms-donut-svg">
                      <circle cx="60" cy="60" r="46" fill="none" stroke="#eef2ff" strokeWidth="14" />
                      {(() => {
                        const total = Math.max(1, allEmployees.length);
                        const circumference = 2 * Math.PI * 46;
                        let offset = 0;
                        return stackGroups.map((g) => {
                          const dash = (g.count / total) * circumference;
                          const el = (
                            <circle
                              key={g.name}
                              cx="60"
                              cy="60"
                              r="46"
                              fill="none"
                              stroke={g.color}
                              strokeWidth="14"
                              strokeDasharray={`${dash} ${circumference - dash}`}
                              strokeDashoffset={-offset}
                              transform="rotate(-90 60 60)"
                            />
                          );
                          offset += dash;
                          return el;
                        });
                      })()}
                      <text x="60" y="57" textAnchor="middle" className="hrms-donut-num">{allEmployees.length}</text>
                      <text x="60" y="72" textAnchor="middle" className="hrms-donut-lbl">Employees</text>
                    </svg>
                    <div className="hrms-split-list">
                      {stackGroups.map((g) => (
                        <div key={g.name} className="hrms-split-item">
                          <div className="hrms-split-left">
                            <span className="hrms-dot" style={{ background: g.color }} />
                            <span>{g.name}</span>
                          </div>
                          <strong>{g.count}</strong>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Live Attendance Gauge */}
              <div className="hrms-charts-row">
                <div className="hrms-card">
                  <div className="hrms-card-head">
                    <div>
                      <h3>Attendance Overview</h3>
                      <p>Live attendance rate for {selectedMonth}/{selectedYear}</p>
                    </div>
                  </div>
                  <div className="hrms-gauge-wrap">
                    <svg viewBox="0 0 160 95" className="hrms-gauge-svg">
                      <path d="M 15 80 A 65 65 0 0 1 145 80" fill="none" stroke="#e5e7eb" strokeWidth="14" strokeLinecap="round" />
                      <path
                        d="M 15 80 A 65 65 0 0 1 145 80"
                        fill="none"
                        stroke="#3b5bfd"
                        strokeWidth="14"
                        strokeLinecap="round"
                        strokeDasharray="204"
                        strokeDashoffset={204 - (204 * attendanceRate) / 100}
                      />
                      <text x="80" y="74" textAnchor="middle" className="hrms-gauge-val">{attendanceRate}%</text>
                    </svg>
                    <p className="hrms-gauge-note">
                      <strong>{presentCount}</strong> present days recorded out of <strong>{totalTrackedDays}</strong> days in the month.
                    </p>
                  </div>
                </div>
              </div>

              {/* Recent Employees Table (Image 1) */}
              <div className="hrms-card">
                <div className="hrms-card-head">
                  <div>
                    <h3>Recent Employees</h3>
                    <p>Live directory from MySQL</p>
                  </div>
                  <select
                    className="hrms-select"
                    value={stackFilter}
                    onChange={(e) => setStackFilter(e.target.value)}
                  >
                    <option value="ALL">All Stacks</option>
                    {stackGroups.map((g) => (
                      <option key={g.name} value={g.name}>{g.name}</option>
                    ))}
                  </select>
                </div>

                <div className="hrms-table-wrap">
                  <table className="hrms-table">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Name</th>
                        <th>Designation</th>
                        <th>Stack</th>
                        <th>Email</th>
                        <th>Details</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredEmployees.slice(0, 8).map((emp) => (
                        <tr key={emp.empId}>
                          <td>#{emp.empId}</td>
                          <td>
                            <div className="hrms-emp-cell">
                              <span className="hrms-mini-avatar">{getInitials(emp.empName)}</span>
                              <span>{emp.empName}</span>
                            </div>
                          </td>
                          <td>{emp.designation || '—'}</td>
                          <td><span className="hrms-tag">{emp.stack || 'General'}</span></td>
                          <td>{emp.email}</td>
                          <td>
                            <button type="button" className="hrms-link-btn" onClick={() => setViewingEmp(emp)}>View</button>
                          </td>
                        </tr>
                      ))}
                      {filteredEmployees.length === 0 && (
                        <tr><td colSpan="6" className="hrms-muted">No matching employees found.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Right Rail (Image 1) */}
            <aside className="hrms-right-rail">
              <div className="hrms-card">
                <div className="hrms-card-head">
                  <h3>7-Day Attendance</h3>
                </div>
                <div className="hrms-week-strip">
                  {weekActivity.map((d) => (
                    <div key={d.key} className={`hrms-week-day ${d.isToday ? 'today' : ''}`}>
                      <span>{d.dayName}</span>
                      <strong>{d.dayNum}</strong>
                      <span className={`hrms-status-dot ${d.present ? 'present' : ''}`} />
                    </div>
                  ))}
                </div>
              </div>

              <div className="hrms-card">
                <div className="hrms-card-head">
                  <h3>Quick Links</h3>
                </div>
                <div className="hrms-quick-links">
                  <button type="button" onClick={() => setActiveTab('attendance')}>Attendance History <span>›</span></button>
                  <button type="button" onClick={() => { setActiveTab('employees'); setEmpSubTab('org'); }}>Organization Chart <span>›</span></button>
                  <button type="button" onClick={() => setActiveTab('payroll')}>Payroll Overview <span>›</span></button>
                </div>
              </div>
            </aside>
          </div>
        )}

        {/* EXECUTIVE OVERVIEW TAB (Uploaded Reference) */}
        {activeTab === 'execOverview' && (
          <div className="hrms-center-col">
            <div className="hrms-exec-header">
              <div className="hrms-greeting">
                <h1>Hello, {employeeName}</h1>
              </div>
              <div className="hrms-topbar-actions">
                <button type="button" className="hrms-btn hrms-btn-outline" onClick={() => handleMarkAttendance('checkin')}>
                  Add Attendance
                </button>
                <button type="button" className="hrms-btn hrms-btn-outline" onClick={() => setActiveTab('payroll')}>
                  Update Payroll
                </button>
                <button type="button" className="hrms-btn hrms-btn-primary" onClick={openAddModal}>
                  + Add Employee
                </button>
              </div>
            </div>

            <div className="hrms-exec-top-grid">
              <div className="hrms-kpi-grid-2x2">
                <div className="hrms-card hrms-kpi">
                  <span className="hrms-kpi-label">Attendance Rate</span>
                  <div className="hrms-kpi-row">
                    <strong>{attendanceRate}%</strong>
                    <span className="hrms-badge hrms-badge-green">+{presentCount} days</span>
                  </div>
                </div>
                <div className="hrms-card hrms-kpi">
                  <span className="hrms-kpi-label">Total Employees</span>
                  <div className="hrms-kpi-row">
                    <strong>{allEmployees.length}</strong>
                    <span className="hrms-badge hrms-badge-green">Active</span>
                  </div>
                </div>
              </div>

              <div className="hrms-card">
                <div className="hrms-card-head">
                  <div>
                    <h3>Workforce Overview</h3>
                    <p>Job level summary in your company</p>
                  </div>
                </div>
                <div className="hrms-split-list" style={{ marginTop: 14 }}>
                  {stackGroups.length === 0 ? (
                    <p className="hrms-muted">No employee data yet.</p>
                  ) : (
                    stackGroups.map((g) => (
                      <div key={g.name} className="hrms-split-item">
                        <span><span className="hrms-dot" style={{ background: g.color }} /> {g.name}</span>
                        <strong>{g.count}</strong>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="hrms-charts-row">
              <div className="hrms-card">
                <div className="hrms-card-head">
                  <div>
                    <h3>Understand Your Workforce</h3>
                    <p>Team members by department</p>
                  </div>
                </div>
                <div className="hrms-pill-chart">
                  {stackGroups.map((g, idx) => (
                    <div key={g.name} className="hrms-pill-col">
                      <span className="hrms-pill-val">{g.count}</span>
                      <div className="hrms-pill-track">
                        <div
                          className="hrms-pill-fill"
                          style={{
                            height: `${Math.max(18, Math.round((g.count / maxStackCount) * 100))}%`,
                            background: g.color
                          }}
                        />
                      </div>
                      <span className="hrms-pill-label">{g.name}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="hrms-card">
                <div className="hrms-card-head">
                  <div>
                    <h3>Recent Payroll</h3>
                    <p>Payroll records for this employee</p>
                  </div>
                </div>
                <table className="hrms-table">
                  <thead>
                    <tr>
                      <th>Month / Year</th>
                      <th>Present Days</th>
                      <th>Net Salary</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payrollHistory.length === 0 ? (
                      <tr><td colSpan="3" className="hrms-muted">No payroll records yet.</td></tr>
                    ) : (
                      payrollHistory.slice(0, 5).map((p) => (
                        <tr key={p.id}>
                          <td>{p.month}/{p.year}</td>
                          <td>{p.presentDays}</td>
                          <td>₹{Number(p.netSalary).toFixed(2)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* EMPLOYEES & ORG CHART TAB (Image 2) */}
        {activeTab === 'employees' && (
          <div className="hrms-card">
            <div className="hrms-card-head">
              <div>
                <h2>Employee Directory</h2>
                <p>Manage employees &amp; view organization chart</p>
              </div>
              <div className="hrms-subtabs">
                <button
                  type="button"
                  className={empSubTab === 'manage' ? 'active' : ''}
                  onClick={() => setEmpSubTab('manage')}
                >
                  Manage Employees
                </button>
                <button
                  type="button"
                  className={empSubTab === 'org' ? 'active' : ''}
                  onClick={() => setEmpSubTab('org')}
                >
                  Organization Chart
                </button>
              </div>
            </div>

            {empSubTab === 'manage' ? (
              <div className="hrms-table-wrap">
                <table className="hrms-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Name</th>
                      <th>Designation</th>
                      <th>Stack</th>
                      <th>Email</th>
                      <th>Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredEmployees.map((emp) => (
                      <tr key={emp.empId}>
                        <td>#{emp.empId}</td>
                        <td>{emp.empName}</td>
                        <td>{emp.designation || '—'}</td>
                        <td><span className="hrms-tag">{emp.stack || 'General'}</span></td>
                        <td>{emp.email}</td>
                        <td>
                          <button type="button" className="hrms-link-btn" onClick={() => setViewingEmp(emp)}>View</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="hrms-org-grid">
                {stackGroups.map((group) => (
                  <div key={group.name} className="hrms-org-col">
                    <div className="hrms-org-header" style={{ background: group.color }}>
                      {group.name} ({group.count})
                    </div>
                    <div className="hrms-org-cards">
                      {group.members.map((m) => (
                        <div key={m.empId} className="hrms-org-card">
                          <div className="hrms-mini-avatar">{getInitials(m.empName)}</div>
                          <div>
                            <strong>{m.empName}</strong>
                            <span>{m.designation || 'Team Member'}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ATTENDANCE TAB */}
        {activeTab === 'attendance' && (
          <div className="hrms-card">
            <div className="hrms-card-head">
              <div>
                <h2>Attendance Records</h2>
                <p>Monthly filter &amp; daily check-in logs</p>
              </div>
              <div className="hrms-filter-row">
                <select className="hrms-select" value={selectedMonth} onChange={(e) => setSelectedMonth(Number(e.target.value))}>
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                    <option key={m} value={m}>Month {m}</option>
                  ))}
                </select>
                <input
                  type="number"
                  className="hrms-input-sm"
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="hrms-table-wrap">
              <table className="hrms-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Status</th>
                    <th>Check In</th>
                    <th>Check Out</th>
                  </tr>
                </thead>
                <tbody>
                  {attendanceLoading ? (
                    <tr><td colSpan="4">Loading attendance...</td></tr>
                  ) : attendance.length === 0 ? (
                    <tr><td colSpan="4" className="hrms-muted">No attendance records found.</td></tr>
                  ) : (
                    attendance.map((rec, idx) => (
                      <tr key={rec.attendanceId || idx}>
                        <td>{formatDate(rec.attendancedate)}</td>
                        <td><span className="hrms-tag">{rec.status || 'PRESENT'}</span></td>
                        <td>{formatTime(rec.inTime)}</td>
                        <td>{formatTime(rec.outTime)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* PAYROLL TAB */}
        {activeTab === 'payroll' && (
          <div className="hrms-center-col">
            <div className="hrms-card">
              <div className="hrms-card-head">
                <div>
                  <h2>Payroll Management</h2>
                </div>
                <div className="hrms-filter-row">
                  <input
                    type="number"
                    className="hrms-input-sm"
                    style={{ width: 90 }}
                    value={workingDays}
                    onChange={(e) => setWorkingDays(Number(e.target.value))}
                    title="Total Working Days"
                  />
                  <button
                    type="button"
                    className="hrms-btn hrms-btn-primary"
                    disabled={payrollSaving}
                    onClick={handleCalculatePayroll}
                  >
                    {payrollSaving ? 'Calculating...' : 'Calculate From Attendance'}
                  </button>
                </div>
              </div>

              <form onSubmit={handleSaveStructure} className="hrms-kpi-grid" style={{ marginBottom: 16 }}>
                <div>
                  <span className="hrms-kpi-label">Basic Salary</span>
                  <input type="number" className="hrms-input-sm" style={{ width: '100%' }} value={salaryForm.basicSalary} onChange={(e) => setSalaryForm({ ...salaryForm, basicSalary: e.target.value })} />
                </div>
                <div>
                  <span className="hrms-kpi-label">HRA</span>
                  <input type="number" className="hrms-input-sm" style={{ width: '100%' }} value={salaryForm.hra} onChange={(e) => setSalaryForm({ ...salaryForm, hra: e.target.value })} />
                </div>
                <div>
                  <span className="hrms-kpi-label">Other Allowance</span>
                  <input type="number" className="hrms-input-sm" style={{ width: '100%' }} value={salaryForm.otherAllowance} onChange={(e) => setSalaryForm({ ...salaryForm, otherAllowance: e.target.value })} />
                </div>
                <div>
                  <span className="hrms-kpi-label">PF</span>
                  <input type="number" className="hrms-input-sm" style={{ width: '100%' }} value={salaryForm.pf} onChange={(e) => setSalaryForm({ ...salaryForm, pf: e.target.value })} />
                </div>
                <div>
                  <span className="hrms-kpi-label">ESI</span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input type="number" className="hrms-input-sm" style={{ width: '50%' }} value={salaryForm.esi} onChange={(e) => setSalaryForm({ ...salaryForm, esi: e.target.value })} />
                    <button type="submit" className="hrms-btn hrms-btn-outline" disabled={payrollSaving}>Save</button>
                  </div>
                </div>
              </form>
            </div>

            <div className="hrms-card">
              <div className="hrms-card-head">
                <h3>Payroll History</h3>
              </div>
              <div className="hrms-table-wrap">
                <table className="hrms-table">
                  <thead>
                    <tr>
                      <th>Month / Year</th>
                      <th>Working Days</th>
                      <th>Present Days</th>
                      <th>Gross Salary</th>
                      <th>Deductions</th>
                      <th>Net Salary</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payrollHistory.length === 0 ? (
                      <tr><td colSpan="6" className="hrms-muted">No payroll records yet. Save structure and click Calculate.</td></tr>
                    ) : (
                      payrollHistory.map((p) => (
                        <tr key={p.id}>
                          <td>{p.month}/{p.year}</td>
                          <td>{p.totalWorkingDays}</td>
                          <td>{p.presentDays}</td>
                          <td>₹{Number(p.grossSalary).toFixed(2)}</td>
                          <td>₹{Number(p.absentDeduction + p.pf + p.esi).toFixed(2)}</td>
                          <td><strong>₹{Number(p.netSalary).toFixed(2)}</strong></td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Read-Only Employee Details Modal */}
      {viewingEmp && (
        <div className="hrms-modal-backdrop" onClick={() => setViewingEmp(null)}>
          <div className="hrms-modal" onClick={(e) => e.stopPropagation()}>
            <h3>Employee Details</h3>
            <div className="hrms-modal-form">
              <p><strong>Employee ID:</strong> #{viewingEmp.empId}</p>
              <p><strong>Name:</strong> {viewingEmp.empName || '—'}</p>
              <p><strong>Designation:</strong> {viewingEmp.designation || '—'}</p>
              <p><strong>Tech stack:</strong> {viewingEmp.stack || 'General'}</p>
              <p><strong>Email:</strong> {viewingEmp.email || '—'}</p>
            </div>
            <div className="hrms-modal-actions">
              <button type="button" className="hrms-btn hrms-btn-primary" onClick={() => setViewingEmp(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Employee Modal */}
      {showEmpModal && (
        <div className="hrms-modal-backdrop" onClick={() => setShowEmpModal(false)}>
          <div className="hrms-modal" onClick={(e) => e.stopPropagation()}>
            <h3>{editingEmp ? 'Edit Employee' : 'Add New Employee'}</h3>
            <form onSubmit={handleSaveEmployee} className="hrms-modal-form">
              {!editingEmp && (
                <input
                  type="number"
                  placeholder="Employee ID"
                  required
                  value={empForm.empId}
                  onChange={(e) => setEmpForm({ ...empForm, empId: e.target.value })}
                />
              )}
              <input
                type="text"
                placeholder="Full Name"
                required
                value={empForm.empName}
                onChange={(e) => setEmpForm({ ...empForm, empName: e.target.value })}
              />
              <input
                type="email"
                placeholder="Email"
                required
                value={empForm.email}
                onChange={(e) => setEmpForm({ ...empForm, email: e.target.value })}
              />
              <input
                type="text"
                placeholder="Designation"
                required
                value={empForm.designation}
                onChange={(e) => setEmpForm({ ...empForm, designation: e.target.value })}
              />
              <input
                type="text"
                placeholder="Stack / Department"
                required
                value={empForm.stack}
                onChange={(e) => setEmpForm({ ...empForm, stack: e.target.value })}
              />
              {!editingEmp && (
                <input
                  type="password"
                  placeholder="Password"
                  required
                  value={empForm.password}
                  onChange={(e) => setEmpForm({ ...empForm, password: e.target.value })}
                />
              )}
              <div className="hrms-modal-actions">
                <button type="button" className="hrms-btn hrms-btn-outline" onClick={() => setShowEmpModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="hrms-btn hrms-btn-primary" disabled={empSaving}>
                  {empSaving ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Dashboard;
