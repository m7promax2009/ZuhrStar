import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useSelector, useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { setCredentials, logout } from "../../redux/authSlice";
import { Users, BookOpen, Calendar, AlertTriangle, RefreshCw, Check, X, GraduationCap, ChevronDown, Loader2, Clock } from "lucide-react";

const API_BASE = "https://zuhr-star-production.up.railway.app/api";

const A = (v) => (Array.isArray(v?.data) ? v.data : Array.isArray(v) ? v : []);
const gid = (g) => String(g?.group_id ?? g?.id ?? g?._id ?? "");
const sid = (s) => String(s?.student_id ?? s?.studentId ?? s?.id ?? s?._id ?? s?.code ?? "");
const sGroups = (s) => {
  const r = [];
  if (Array.isArray(s?.groups)) r.push(...s.groups.map(String));
  if (s?.group_id) r.push(String(s.group_id));
  if (s?.groupId) r.push(String(s.groupId));
  return Array.from(new Set(r));
};
const attKey = (g, s, d) => `${g}:${s}:${d}`;
const normName = (t) => (t ? String(t).trim().toLowerCase() : "");
const gTeacherNames = (g) => {
  const arr = Array.isArray(g?.teachers) ? g.teachers : [];
  const list = [
    g?.teacher_fullName, g?.teacherFullName, g?.teacher_name, g?.teacherName,
    g?.fullName, g?.owner_name, g?.ownerFullName, g?.teacher?.fullName, g?.teacher?.name,
    ...arr.map((t) => t?.fullName || t?.full_name || t?.name)
  ].filter(Boolean).map(normName);
  return Array.from(new Set(list));
};
const niceStudent = (s) => {
  const name = s.full_name || s.fullName || `${s.name || ""} ${s.surname || ""}`.trim() || "Nomalum talaba";
  return { ...s, name };
};

const getDaysConfig = (g) => {
  const d = g?.days || {};
  return { odd: !!d.odd_days, even: !!d.even_days, every: !!d.every_days };
};

const isClassDay = (dayNumber, group) => {
  const cfg = getDaysConfig(group);
  if (cfg.every) return true;
  if (cfg.odd && dayNumber % 2 === 1) return true;
  if (cfg.even && dayNumber % 2 === 0) return true;
  return false;
};

const daysBadge = (g) => {
  const cfg = getDaysConfig(g);
  if (cfg.every) return "Har kuni";
  if (cfg.odd) return "Toq kunlar";
  if (cfg.even) return "Juft kunlar";
  return "—";
};

export default function Guruhlar() {
	const dispatch = useDispatch()
	const navigate = useNavigate()
	const accessToken = useSelector(s => s?.auth?.accessToken)
	const refreshToken = useSelector(s => s?.auth?.refreshToken)
	const user = useSelector(s => s?.auth?.user)
	const teacherNameRedux =
		useSelector(
			s =>
				s?.auth?.user?.fullName ||
				s?.auth?.user?.full_name ||
				s?.auth?.user?.name
		) || ''

	const [loading, setLoading] = useState({ boot: true, attendance: false })
	const [error, setError] = useState(null)
	const [allGroups, setAllGroups] = useState([])
	const [groups, setGroups] = useState([])
	const [allStudents, setAllStudents] = useState([])
	const [students, setStudents] = useState([])
	const [selectedGroup, setSelectedGroup] = useState(null)
	const [attendance, setAttendance] = useState({})
	const [showOptions, setShowOptions] = useState(null)
	const [selectedMonth, setSelectedMonth] = useState(null)

	const months = useMemo(() => {
		const now = new Date()
		const result = []
		for (let i = -3; i <= 3; i++) {
			const d = new Date(now.getFullYear(), now.getMonth() + i, 1)
			result.push({
				label: d.toLocaleDateString('en-US', {
					month: 'long',
					year: '2-digit',
				}),
				month: d.getMonth(),
				year: d.getFullYear(),
				isCurrent:
					d.getMonth() === now.getMonth() &&
					d.getFullYear() === now.getFullYear(),
			})
		}
		return result
	}, [])

	useEffect(() => {
		const current = months.find(m => m.isCurrent)
		if (current) setSelectedMonth(current)
	}, [months])

	const startOfMonthISO = useMemo(() => {
		if (!selectedMonth) return null
		const d = new Date(selectedMonth.year, selectedMonth.month, 1)
		d.setHours(0, 0, 0, 0)
		return d.toISOString()
	}, [selectedMonth])

	const endOfMonthISO = useMemo(() => {
		if (!selectedMonth) return null
		const d = new Date(selectedMonth.year, selectedMonth.month + 1, 0)
		d.setHours(23, 59, 59, 999)
		return d.toISOString()
	}, [selectedMonth])

	const monthDays = useMemo(() => {
		if (!selectedMonth) return []
		const y = selectedMonth.year
		const m = selectedMonth.month
		const today = new Date()
		return Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => {
			const day = i + 1
			const d = new Date(y, m, day)
			const dayOfWeek = d.getDay()
			if (dayOfWeek === 0 || dayOfWeek === 2) return null
			return {
				day,
				date: d,
				isWeekend: dayOfWeek === 6,
				isToday:
					day === today.getDate() &&
					m === today.getMonth() &&
					y === today.getFullYear(),
				dateLabel: `${String(day).padStart(2, '0')}.${String(m + 1).padStart(
					2,
					'0'
				)}`,
				dayName: d.toLocaleDateString('uz-UZ', { weekday: 'short' }),
			}
		}).filter(Boolean)
	}, [selectedMonth])

	const classDays = useMemo(() => {
		if (!selectedGroup) return monthDays
		return monthDays.filter(d => isClassDay(d.day, selectedGroup))
	}, [monthDays, selectedGroup])

	const refreshAccessToken = useCallback(async () => {
		if (!refreshToken) {
			dispatch(logout())
			return null
		}
		const r = await fetch(`${API_BASE}/auth/refresh`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ refreshToken }),
		})
		if (!r.ok) {
			dispatch(logout())
			throw new Error('Token refresh failed')
		}
		const data = await r.json()
		dispatch(
			setCredentials({
				accessToken: data.accessToken,
				refreshToken: data.refreshToken,
			})
		)
		return data.accessToken
	}, [refreshToken, dispatch])

	const authFetch = useCallback(
		async (url, opts = {}) => {
			const attempt = async token => {
				const r = await fetch(url, {
					...opts,
					headers: {
						Authorization: `Bearer ${token}`,
						...(opts.body ? { 'Content-Type': 'application/json' } : {}),
						...(opts.headers || {}),
					},
				})
				if (r.status === 401) throw new Error('401')
				if (!r.ok) throw new Error(await r.text())
				return r.json().catch(() => ({}))
			}
			try {
				return await attempt(accessToken || (await refreshAccessToken()))
			} catch (e) {
				if (String(e.message).includes('401')) {
					const t = await refreshAccessToken()
					if (!t) throw e
					return await attempt(t)
				}
				throw e
			}
		},
		[accessToken, refreshAccessToken]
	)

	const loadAttendance = useCallback(
		async group => {
			const g = gid(group)
			if (!g || !startOfMonthISO || !endOfMonthISO) {
				setAttendance({})
				return
			}
			setLoading(p => ({ ...p, attendance: true }))
			try {
				const data = await authFetch(
					`${API_BASE}/Attendance?group_id=${g}&start_date=${startOfMonthISO}&end_date=${endOfMonthISO}`
				)
				const map = {}
				if (Array.isArray(data)) {
					data.forEach(r => {
						const d = new Date(r.date).getDate()
						const key = attKey(String(r.group_id), String(r.student_id), d)
						map[key] = r.status ? 'present' : 'absent'
					})
				}
				setAttendance(map)
			} catch (err) {
				console.error('❌ ATTENDANCE ERROR:', err)
			} finally {
				setLoading(p => ({ ...p, attendance: false }))
			}
		},
		[authFetch, startOfMonthISO, endOfMonthISO]
	)

	useEffect(() => {
		;(async () => {
			try {
				setLoading(p => ({ ...p, boot: true }))
				if (!accessToken && !refreshToken) return

				const [gRaw, sRaw] = await Promise.all([
					authFetch(`${API_BASE}/groups`),
					authFetch(`${API_BASE}/students`),
				])

				const gList = A(gRaw)
				const sList = A(sRaw).map(niceStudent)
				setAllGroups(gList)
				setAllStudents(sList)

				const norm = normName(teacherNameRedux)
				const filtered = gList.filter(g => {
					const names = gTeacherNames(g)
					return names.some(
						n => n === norm || n.includes(norm) || norm.includes(n)
					)
				})
				setGroups(filtered)

				if (filtered.length) {
					const first = filtered[0]
					setSelectedGroup(first)
					const st = sList
						.filter(s => sGroups(s).some(x => String(x) === gid(first)))
						.map(niceStudent)
					setStudents(st)
				}
			} catch (e) {
				setError(String(e?.message || e))
			} finally {
				setLoading(p => ({ ...p, boot: false }))
			}
		})()
	}, [accessToken, refreshToken, authFetch, teacherNameRedux])

	useEffect(() => {
		if (selectedGroup && startOfMonthISO && endOfMonthISO) {
			loadAttendance(selectedGroup)
		}
	}, [selectedGroup, startOfMonthISO, endOfMonthISO, loadAttendance])

	const handleGroupSelect = async g => {
		setSelectedGroup(g)
		const st = allStudents
			.filter(s => sGroups(s).some(x => String(x) === gid(g)))
			.map(niceStudent)
		setStudents(st)
	}

	const markAttendance = async (studentId, day, status) => {
		const g = gid(selectedGroup)
		if (!g) return
		const k = attKey(g, studentId, day)
		const prev = attendance[k] ?? null

		try {
			setAttendance(p => ({ ...p, [k]: status }))
			const d = new Date(selectedMonth.year, selectedMonth.month, Number(day))
			d.setHours(8, 30, 0, 0)

			await authFetch(`${API_BASE}/Attendance`, {
				method: 'POST',
				body: JSON.stringify({
					date: d.toISOString(),
					group_id: g,
					student_id: String(studentId),
					status: status === 'present',
				}),
			})
			setShowOptions(null)
		} catch (e) {
			setAttendance(p => ({ ...p, [k]: prev }))
		}
	}

	const getStatusCls = s =>
		s === 'present'
			? 'bg-gradient-to-br from-emerald-400 to-teal-500 text-white shadow-md shadow-emerald-200'
			: s === 'absent'
			? 'bg-gradient-to-br from-rose-400 to-red-500 text-white shadow-md shadow-red-200'
			: 'bg-[#eaf3ff] hover:bg-[#d4e8ff]'

	if (loading.boot) {
		return (
			<div className='min-h-screen bg-[#f3f9fe] flex items-center justify-center'>
				<Loader2 className='w-8 h-8 animate-spin text-[#0066CC]' />
			</div>
		)
	}

	return (
		<div className='min-h-screen bg-[#f3f9fe]'>
			{/* ━━━ GRADIENT HEADER ━━━ */}
			<div className='bg-gradient-to-r from-[#0066CC] to-[#0099CC] shadow-lg'>
				<div className='max-w-7xl mx-auto px-6 py-6'>
					<div className='flex items-center justify-between'>
						<div className='flex items-center gap-4'>
							<div className='w-12 h-12 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center'>
								<GraduationCap className='w-6 h-6 text-white' />
							</div>
							<div>
								<h1 className='text-2xl font-bold text-white'>Mentor Panel</h1>
								<p className='text-blue-100 text-sm mt-0.5'>Davomat boshqaruvi</p>
							</div>
						</div>
						<div className='flex items-center gap-3'>
							{selectedGroup && (
								<div className='relative'>
									<select
										value={gid(selectedGroup)}
										onChange={e => {
											const g = groups.find(x => gid(x) === e.target.value)
											if (g) handleGroupSelect(g)
										}}
										className='appearance-none bg-white/20 backdrop-blur-md border border-white/30 rounded-xl px-4 py-2.5 pr-10 font-semibold text-white focus:outline-none focus:ring-2 focus:ring-white/50 min-w-[200px]'
									>
										{groups.map(g => (
											<option key={gid(g)} value={gid(g)} className='text-gray-900'>
												{g.name}
											</option>
										))}
									</select>
									<ChevronDown className='absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white pointer-events-none' />
								</div>
							)}
							<button
								onClick={() => window.location.reload()}
								className='p-2.5 bg-white/20 backdrop-blur-md hover:bg-white/30 rounded-xl transition-colors'
							>
								<RefreshCw className='w-5 h-5 text-white' />
							</button>
						</div>
					</div>
				</div>
			</div>

			{error && (
				<div className='max-w-7xl mx-auto px-6 mt-6'>
					<div className='bg-red-50 border border-red-200 rounded-2xl p-4 flex items-start gap-3'>
						<AlertTriangle className='w-5 h-5 text-red-600 flex-shrink-0 mt-0.5' />
						<div className='text-sm text-red-700'>{error}</div>
					</div>
				</div>
			)}

			<div className='max-w-7xl mx-auto px-6 py-8'>
				{!selectedGroup ? (
					<div className='text-center py-20'>
						<div className='w-16 h-16 bg-white rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-sm'>
							<Users className='w-8 h-8 text-gray-400' />
						</div>
						<p className='text-gray-500 text-lg'>Guruh topilmadi</p>
					</div>
				) : (
					<>
						{/* ━━━ HERO CARD (5 ta kichik card o'rniga) ━━━ */}
						<div className='bg-white rounded-3xl shadow-sm border border-gray-100 p-6 mb-6 overflow-hidden relative'>
							<div className='absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-blue-50 to-transparent rounded-full blur-3xl -z-10' />
							
							<div className='flex flex-col md:flex-row items-start md:items-center justify-between gap-6'>
								<div className='flex-1'>
									<div className='flex items-center gap-3 mb-3'>
										<div className='w-12 h-12 bg-gradient-to-br from-[#0066CC] to-[#0099CC] rounded-2xl flex items-center justify-center shadow-md'>
											<BookOpen className='w-6 h-6 text-white' />
										</div>
										<div>
											<h2 className='text-2xl font-bold text-gray-900'>
												{selectedGroup?.course || selectedGroup?.courseName || 'Guruh'}
											</h2>
											<p className='text-gray-500 text-sm'>{selectedGroup?.name}</p>
										</div>
									</div>
									
									<div className='flex flex-wrap items-center gap-4 mt-4'>
										<div className='flex items-center gap-2'>
											<Clock className='w-4 h-4 text-[#0099CC]' />
											<span className='text-sm font-medium text-gray-700'>
												{selectedGroup?.start_time || '—'}
											</span>
										</div>
										<div className='w-1 h-1 rounded-full bg-gray-300' />
										<div className='flex items-center gap-2'>
											<Calendar className='w-4 h-4 text-[#0099CC]' />
											<span className='text-sm font-medium text-gray-700'>
												{daysBadge(selectedGroup)}
											</span>
										</div>
										<div className='w-1 h-1 rounded-full bg-gray-300' />
										<div className='flex items-center gap-2'>
											<Users className='w-4 h-4 text-[#0099CC]' />
											<span className='text-sm font-medium text-gray-700'>
												{students.length} o'quvchi
											</span>
										</div>
									</div>
								</div>

								<button
									onClick={() =>
										navigate('/mentor/guruhlar/dars-jadvali', {
											state: { group: selectedGroup },
										})
									}
									className='px-6 py-3 bg-gradient-to-r from-[#0066CC] to-[#0099CC] text-white rounded-2xl hover:shadow-lg hover:scale-105 transition-all font-semibold flex items-center gap-2 shadow-md'
								>
									<BookOpen className='w-5 h-5' />
									Dars jadvali
								</button>
							</div>
						</div>

						{/* ━━━ MONTH SELECTOR (Chip style) ━━━ */}
						<div className='mb-6 -mx-6 px-6 md:mx-0 md:px-0'>
							<div className='overflow-x-auto pb-2'>
								<div className='flex gap-2 min-w-max'>
									{months.map((m, i) => (
										<button
											key={i}
											onClick={() => setSelectedMonth(m)}
											className={`px-5 py-2.5 rounded-full font-medium whitespace-nowrap transition-all text-sm border ${
												selectedMonth?.label === m.label
													? 'bg-gradient-to-r from-[#0066CC] to-[#0099CC] text-white shadow-md border-transparent'
													: 'bg-white text-gray-700 border-gray-200 hover:border-[#0066CC] hover:text-[#0066CC]'
											}`}
										>
											{m.label}
										</button>
									))}
								</div>
							</div>
						</div>

						{/* ━━━ ATTENDANCE TABLE ━━━ */}
						{loading.attendance ? (
							<div className='bg-white rounded-3xl shadow-sm border border-gray-100 flex items-center justify-center h-96'>
								<Loader2 className='w-8 h-8 animate-spin text-[#0066CC]' />
							</div>
						) : (
							<div className='bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden'>
								<div className='overflow-x-auto'>
									<table className='w-full border-collapse min-w-[800px]'>
										<thead className='sticky top-0 z-10'>
											<tr className='bg-[#f3f9fe]'>
												<th className='sticky left-0 z-20 bg-[#f3f9fe] text-left px-6 py-4 font-semibold text-gray-900 border-r border-gray-200 min-w-[240px]'>
													<div className='flex items-center gap-2'>
														<Users className='w-5 h-5 text-[#0066CC]' />
														O'quvchilar ro'yxati
													</div>
												</th>
												{classDays.map(d => (
													<th
														key={d.day}
														className={`px-3 py-4 text-center min-w-[70px] ${d.isToday ? 'bg-blue-100' : ''}`}
													>
														<div className='text-sm font-bold text-gray-900'>
															{d.dateLabel}
														</div>
														<div className='text-xs text-gray-500 mt-0.5'>
															{d.dayName}
														</div>
													</th>
												))}
											</tr>
										</thead>
										<tbody>
											{students.map((s, i) => (
												<tr
													key={sid(s)}
													className='border-b border-gray-100 hover:bg-blue-50/30 transition-colors'
												>
													<td className='sticky left-0 bg-white z-10 px-6 py-4 border-r border-gray-100'>
														<div className='flex items-center gap-3'>
															<span className='w-8 h-8 rounded-xl bg-gradient-to-br from-[#0066CC] to-[#0099CC] text-white text-sm flex items-center justify-center font-bold shadow-sm'>
																{i + 1}
															</span>
															<span className='font-medium text-gray-900'>
																{s.name}
															</span>
														</div>
													</td>
													{classDays.map(d => {
														const k = attKey(gid(selectedGroup), sid(s), d.day)
														const status = attendance[k] || null

														return (
															<td
																key={d.day}
																className={`px-2 py-3 text-center relative ${d.isToday ? 'bg-blue-50/50' : ''}`}
															>
																<button
																	onClick={() =>
																		setShowOptions(k === showOptions ? null : k)
																	}
																	className={`w-10 h-10 rounded-xl flex items-center justify-center mx-auto transition-all hover:scale-110 active:scale-95 ${getStatusCls(
																		status
																	)}`}
																>
																	{status === 'present' && (
																		<Check className='w-5 h-5 stroke-[3]' />
																	)}
																	{status === 'absent' && (
																		<X className='w-5 h-5 stroke-[3]' />
																	)}
																</button>

																{showOptions === k && (
																	<div className='absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-[9999]'>
																		<div className='bg-white rounded-2xl shadow-2xl border border-gray-100 p-2 flex gap-2'>
																			<button
																				onClick={() =>
																					markAttendance(sid(s), d.day, 'present')
																				}
																				className='w-11 h-11 bg-gradient-to-br from-emerald-400 to-teal-500 text-white rounded-xl flex items-center justify-center hover:scale-105 transition-all shadow-md shadow-emerald-200'
																			>
																				<Check className='w-5 h-5 stroke-[3]' />
																			</button>
																			<button
																				onClick={() =>
																					markAttendance(sid(s), d.day, 'absent')
																				}
																				className='w-11 h-11 bg-gradient-to-br from-rose-400 to-red-500 text-white rounded-xl flex items-center justify-center hover:scale-105 transition-all shadow-md shadow-red-200'
																			>
																				<X className='w-5 h-5 stroke-[3]' />
																			</button>
																		</div>
																		<div className='absolute top-full left-1/2 -translate-x-1/2 w-0 h-0 border-l-[7px] border-r-[7px] border-t-[8px] border-l-transparent border-r-transparent border-t-white' />
																	</div>
																)}
															</td>
														)
													})}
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

			{showOptions && (
				<div
					className='fixed inset-0 z-[9998] bg-black/5'
					onClick={() => setShowOptions(null)}
				/>
			)}
		</div>
	)
}