import React, { useEffect, useState, useMemo, useCallback } from 'react'
import { useSelector, useDispatch } from 'react-redux'
import { setCredentials } from '../../redux/authSlice'
import {
	Clock,
	Search,
	Users,
	ChevronLeft,
	Check,
	X,
	ChevronDown,
	Loader2,
	GraduationCap,
	User,
	MoreVertical,
} from 'lucide-react'

const API_BASE = 'https://zuhr-star-production.up.railway.app/api'

const gid = g => String(g?.group_id ?? g?.id ?? g?._id ?? '')
const sid = s => String(s?.student_id ?? s?.studentId ?? s?.id ?? s?._id ?? '')
const attKey = (g, s, dateStr) => `${g}:${s}:${dateStr}`

const niceStudent = s => {
	const nameParts = [s?.full_name || s?.fullName, s?.name, s?.surname].filter(Boolean)
	const name = nameParts.join(' ').trim() || "Noma'lum"
	return { ...s, name }
}

const getWeekdayConfig = group => {
	const days = group?.days || {}
	return { odd: !!days.odd_days, even: !!days.even_days, every: !!days.every_days }
}

const isClassDay = (dayOfMonth, group) => {
	const cfg = getWeekdayConfig(group)
	if (cfg.every) return true
	const date = new Date(group.selectedYear, group.selectedMonth, dayOfMonth)
	const weekday = date.getDay()
	if (cfg.odd && [1, 3, 5].includes(weekday)) return true
	if (cfg.even && [2, 4, 6].includes(weekday)) return true
	return false
}

const daysBadge = g => {
	const cfg = getWeekdayConfig(g)
	if (cfg.every) return 'Har kuni'
	if (cfg.odd) return 'Dush · Chorsh · Jum'
	if (cfg.even) return 'Sesh · Paysh · Shan'
	return '—'
}

const toLocalDateStr = d =>
	`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

const getCapacityColor = (current, total) => {
	const p = (current / total) * 100
	if (p >= 90) return 'bg-red-500'
	if (p >= 70) return 'bg-yellow-500'
	return 'bg-emerald-500'
}

const getCapacityBg = (current, total) => {
	const p = (current / total) * 100
	if (p >= 90) return 'bg-red-50'
	if (p >= 70) return 'bg-yellow-50'
	return 'bg-emerald-50'
}

const Guruhlar = () => {
	const dispatch = useDispatch()
	const accessToken = useSelector(state => state.auth.accessToken)
	const refreshToken = useSelector(state => state.auth.refreshToken)

	const [groups, setGroups] = useState([])
	const [selectedGroup, setSelectedGroup] = useState(null)
	const [students, setStudents] = useState([])
	const [attendance, setAttendance] = useState({})
	const [showOptions, setShowOptions] = useState(null)
	const [selectedMonth, setSelectedMonth] = useState(null)
	const [search, setSearch] = useState('')
	const [isLoading, setIsLoading] = useState({ boot: true, attendance: false })

	const months = useMemo(() => {
		const now = new Date()
		const result = []
		for (let i = -3; i <= 3; i++) {
			const d = new Date(now.getFullYear(), now.getMonth() + i, 1)
			result.push({
				label: d.toLocaleDateString('en-US', { month: 'long', year: '2-digit' }),
				month: d.getMonth(),
				year: d.getFullYear(),
				isCurrent: d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(),
			})
		}
		return result
	}, [])

	useEffect(() => {
		const current = months.find(m => m.isCurrent)
		if (current) setSelectedMonth(current)
	}, [months])

	const monthDays = useMemo(() => {
		if (!selectedMonth) return []
		const y = selectedMonth.year
		const m = selectedMonth.month
		const daysInMonth = new Date(y, m + 1, 0).getDate()
		return Array.from({ length: daysInMonth }, (_, i) => {
			const day = i + 1
			const d = new Date(y, m, day)
			const isoLocal = toLocalDateStr(d)
			const now = new Date()
			const isToday = day === now.getDate() && m === now.getMonth() && y === now.getFullYear()
			const dateLabel = `${String(day).padStart(2, '0')}.${String(m + 1).padStart(2, '0')}`
			const dayName = d.toLocaleDateString('uz-UZ', { weekday: 'short' })
			return { day, date: d, dateStr: isoLocal, isToday, dateLabel, dayName }
		})
	}, [selectedMonth])

	const classDays = useMemo(() => {
		if (!selectedGroup) return monthDays
		return monthDays.filter(d =>
			isClassDay(d.day, {
				...selectedGroup,
				selectedYear: selectedMonth?.year,
				selectedMonth: selectedMonth?.month,
			})
		)
	}, [monthDays, selectedGroup, selectedMonth])

	const refreshAccessToken = useCallback(async () => {
		if (!refreshToken) return null
		try {
			const res = await fetch(`${API_BASE}/users/refresh`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ refreshToken }),
			})
			if (!res.ok) throw new Error('Token refresh failed')
			const data = await res.json()
			dispatch(setCredentials(data))
			return data.accessToken
		} catch (err) {
			console.error('refreshAccessToken error:', err)
			return null
		}
	}, [refreshToken, dispatch])

	const authFetch = useCallback(
		async (url, opts = {}) => {
			const attempt = async token => {
				const headers = {
					Authorization: token ? `Bearer ${token}` : undefined,
					'Content-Type': 'application/json',
					...(opts.headers || {}),
				}
				const res = await fetch(url, { ...opts, headers })
				if (res.status === 401) throw new Error('401')
				if (!res.ok) {
					const text = await res.text()
					throw new Error(text || `HTTP ${res.status}`)
				}
				const ct = res.headers.get('content-type') || ''
				if (ct.includes('application/json')) return await res.json()
				return null
			}
			try {
				return await attempt(accessToken)
			} catch (e) {
				if (String(e.message).includes('401')) {
					const newToken = await refreshAccessToken()
					if (!newToken) throw e
					return await attempt(newToken)
				}
				throw e
			}
		},
		[accessToken, refreshAccessToken]
	)

	useEffect(() => {
		if (!accessToken) return
		const load = async () => {
			setIsLoading(prev => ({ ...prev, boot: true }))
			try {
				const gRes = await authFetch(`${API_BASE}/groups`)
				const groupList = Array.isArray(gRes) ? gRes : gRes?.groups || []
				setGroups(groupList)
			} catch (err) {
				console.error('Guruhlar yuklashda xato:', err)
			} finally {
				setIsLoading(prev => ({ ...prev, boot: false }))
			}
		}
		load()
	}, [accessToken, authFetch])

	const handleGroupClick = async group => {
		setSelectedGroup(group)
		setStudents([])
		try {
			const studentsInGroup = (group.students || []).map(niceStudent)
			setStudents(studentsInGroup)
		} catch (err) {
			console.error(err)
		}
	}

	const loadAttendance = useCallback(async () => {
		if (!selectedGroup || !selectedMonth) return
		setIsLoading(prev => ({ ...prev, attendance: true }))
		try {
			const startDate = new Date(selectedMonth.year, selectedMonth.month, 1)
			const endDate = new Date(selectedMonth.year, selectedMonth.month + 1, 0)
			const start = toLocalDateStr(startDate)
			const end = toLocalDateStr(endDate)
			const groupParam = selectedGroup.group_id ?? selectedGroup.id ?? gid(selectedGroup)
			const res = await authFetch(
				`${API_BASE}/attendance?group_id=${groupParam}&start=${start}&end=${end}`
			)
			const data = Array.isArray(res) ? res : res?.attendance || []
			const map = {}
			data.forEach(r => {
				let dateStr = r.date || r.dateStr || ''
				if (dateStr.includes('T')) dateStr = dateStr.split('T')[0]
				if (!dateStr) return
				const key = attKey(gid(selectedGroup), sid(r), dateStr)
				map[key] = r.status === 'present' || r.status === true ? 'present' : 'absent'
			})
			setAttendance(map)
		} catch (err) {
			console.error('Davomat yuklashda xato:', err)
		} finally {
			setIsLoading(prev => ({ ...prev, attendance: false }))
		}
	}, [selectedGroup, selectedMonth, authFetch])

	useEffect(() => {
		if (selectedGroup) loadAttendance()
	}, [selectedGroup, selectedMonth, loadAttendance])

	const canMarkAttendance = dateStr => {
		if (!selectedGroup) return { allowed: false, message: 'Guruh tanlanmagan.' }
		const now = new Date()
		const parts = dateStr.split('-').map(Number)
		if (parts.length !== 3) return { allowed: false, message: "Noto'g'ri sana formatı." }
		const [year, month, day] = parts
		const selectedDate = new Date(year, month - 1, day)
		const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
		todayStart.setHours(0, 0, 0, 0)
		const selectedStart = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate())
		selectedStart.setHours(0, 0, 0, 0)
		if (selectedStart.getTime() < todayStart.getTime())
			return { allowed: false, message: "O'tgan kunlar uchun davomat belgilab bo'lmaydi!" }
		if (selectedStart.getTime() > todayStart.getTime())
			return { allowed: false, message: "Kelajak kunlar uchun davomat belgilab bo'lmaydi!" }
		const startTime = selectedGroup?.start_time || '00:00'
		const endTime = selectedGroup?.end_time || '23:59'
		const parseTime = t => {
			const p = String(t).split(':').map(n => Number(n))
			return {
				h: Math.max(0, Math.min(23, Number.isFinite(p[0]) ? p[0] : 0)),
				m: Math.max(0, Math.min(59, Number.isFinite(p[1]) ? p[1] : 0)),
			}
		}
		const s = parseTime(startTime)
		const e = parseTime(endTime)
		const currentMinutes = now.getHours() * 60 + now.getMinutes()
		const formatTime = t => {
			const p = String(t).split(':')
			return `${(p[0] || '00').padStart(2, '0')}:${(p[1] || '00').padStart(2, '0')}`
		}
		if (currentMinutes < s.h * 60 + s.m)
			return { allowed: false, message: `Dars hali boshlanmagan! Dars vaqti: ${formatTime(startTime)} - ${formatTime(endTime)}` }
		if (currentMinutes > e.h * 60 + e.m)
			return { allowed: false, message: `Dars tugagan! Dars vaqti: ${formatTime(startTime)} - ${formatTime(endTime)}` }
		return { allowed: true }
	}

	const markAttendance = async (studentIdRaw, dateStr, status) => {
		const timeCheck = canMarkAttendance(dateStr)
		if (!timeCheck.allowed) { alert(timeCheck.message); return }
		const studentId = String(studentIdRaw)
		const key = attKey(gid(selectedGroup), studentId, dateStr)
		const prev = attendance[key]
		setAttendance(prevMap => ({ ...prevMap, [key]: status }))
		try {
			const groupVal = selectedGroup.group_id ?? selectedGroup.id ?? gid(selectedGroup)
			const groupNumeric = Number(groupVal)
			const studentNumeric = Number(studentId)
			const payload = {
				group_id: !Number.isNaN(groupNumeric) ? groupNumeric : groupVal,
				student_id: !Number.isNaN(studentNumeric) ? studentNumeric : studentId,
				groupId: gid(selectedGroup),
				studentId,
				date: dateStr,
				status: status === 'present',
			}
			await authFetch(`${API_BASE}/attendance`, { method: 'POST', body: JSON.stringify(payload) })
			setShowOptions(null)
		} catch (err) {
			console.error('Davomat belgilashda xato:', err)
			setAttendance(prevMap => ({ ...prevMap, [key]: prev }))
			let errMsg = err?.message ?? String(err)
			try { const p = JSON.parse(errMsg); if (p?.message) errMsg = p.message } catch {}
			alert('Xatolik: ' + errMsg)
		}
	}

	const getStatusCls = s =>
		s === 'present'
			? 'bg-emerald-500 text-white shadow-md shadow-emerald-200'
			: s === 'absent'
			? 'bg-red-500 text-white shadow-md shadow-red-200'
			: 'bg-[#eaf3ff] hover:bg-[#d4e8ff]'

	const filteredGroups = groups.filter(g =>
		(g.name || '').toLowerCase().includes(search.toLowerCase())
	)

	if (isLoading.boot) {
		return (
			<div className='min-h-screen flex items-center justify-center bg-[#f3f9fe]'>
				<Loader2 className='w-8 h-8 animate-spin text-blue-600' />
			</div>
		)
	}

	// ━━━ GROUP CARDS ━━━
	if (!selectedGroup) {
		return (
			<div className='w-full min-h-screen bg-[#f3f9fe] p-4 md:p-6'>
				<div className='max-w-7xl mx-auto'>
					{/* Header */}
					<div className='flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6'>
						<div>
							<h1 className='text-2xl md:text-3xl font-bold text-gray-900'>Guruhlar</h1>
							<p className='text-gray-500 text-sm mt-1'>Barcha guruhlar va ularning ma'lumotlari</p>
						</div>
						<div className='w-full sm:w-auto'>
							<div className='bg-white px-4 py-2.5 flex items-center gap-2 rounded-xl border border-gray-200 shadow-sm'>
								<Search size={18} className='text-gray-400' />
								<input
									type='text'
									value={search}
									onChange={e => setSearch(e.target.value)}
									className='outline-none text-sm w-full sm:w-56 bg-transparent'
									placeholder='Guruh qidirish...'
								/>
							</div>
						</div>
					</div>

					{/* Cards */}
					<div className='grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5'>
						{filteredGroups.map(group => {
							const studentCount = group.students?.length || 0
							const maxStudents = group.max_students || 20
							const percentage = (studentCount / maxStudents) * 100
							const spotsLeft = maxStudents - studentCount
							return (
								<div
									key={gid(group)}
									onClick={() => handleGroupClick(group)}
									className='group bg-white rounded-2xl shadow-sm border border-gray-100 hover:shadow-xl hover:scale-[1.02] transition-all duration-300 cursor-pointer overflow-hidden'
								>
									<div className='bg-gradient-to-r from-blue-50 to-indigo-50 p-5 border-b border-gray-100'>
										<div className='flex justify-between items-start'>
											<div className='flex-1 min-w-0'>
												<h3 className='font-bold text-xl text-gray-900 mb-1 truncate'>{group.name}</h3>
												<p className='text-blue-600 text-sm font-medium'>{group.course}</p>
											</div>
											<div className='flex items-center gap-2 ml-2 flex-shrink-0'>
												{spotsLeft <= 5 && spotsLeft > 0 && (
													<span className='bg-amber-100 text-amber-700 px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap'>
														{spotsLeft} joy
													</span>
												)}
												{spotsLeft === 0 && (
													<span className='bg-red-100 text-red-700 px-3 py-1 rounded-full text-xs font-semibold'>
														To'ldi
													</span>
												)}
												<button
													onClick={e => e.stopPropagation()}
													className='p-1.5 hover:bg-white rounded-lg transition-colors opacity-0 group-hover:opacity-100'
												>
													<MoreVertical size={16} className='text-gray-500' />
												</button>
											</div>
										</div>
									</div>
									<div className='p-5 space-y-4'>
										<div className='flex items-center gap-3'>
											<div className='w-9 h-9 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0'>
												<Clock size={18} className='text-blue-600' />
											</div>
											<span className='text-gray-700 font-medium'>{group.start_time} - {group.end_time}</span>
										</div>
										<div className='flex items-center gap-3'>
											<div className='w-9 h-9 bg-indigo-100 rounded-lg flex items-center justify-center flex-shrink-0'>
												<User size={18} className='text-indigo-600' />
											</div>
											<span className='text-gray-700 truncate'>
												{group.teacher_fullName || "O'qituvchi kiritilmagan"}
											</span>
										</div>
										<div>
											<div className='flex items-center gap-3 mb-2'>
												<div className={`w-9 h-9 ${getCapacityBg(studentCount, maxStudents)} rounded-lg flex items-center justify-center flex-shrink-0`}>
													<Users size={18} className={percentage >= 90 ? 'text-red-600' : percentage >= 70 ? 'text-yellow-600' : 'text-emerald-600'} />
												</div>
												<span className='text-gray-700 font-medium'>{studentCount} / {maxStudents} o'quvchi</span>
											</div>
											<div className='w-full bg-gray-200 rounded-full h-2 overflow-hidden'>
												<div
													className={`h-full ${getCapacityColor(studentCount, maxStudents)} transition-all duration-500 rounded-full`}
													style={{ width: `${Math.min(percentage, 100)}%` }}
												/>
											</div>
										</div>
										<div className='pt-3 border-t border-gray-100'>
											<span className='inline-flex items-center bg-blue-50 text-blue-700 px-4 py-2 rounded-full text-sm font-medium'>
												📅 {daysBadge(group)}
											</span>
										</div>
									</div>
								</div>
							)
						})}
					</div>

					{filteredGroups.length === 0 && (
						<div className='text-center py-16'>
							<div className='w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4'>
								<Search className='w-8 h-8 text-gray-400' />
							</div>
							<p className='text-gray-500 text-lg'>Guruh topilmadi</p>
						</div>
					)}
				</div>
			</div>
		)
	}

	// ━━━ ATTENDANCE TABLE ━━━
	return (
		<div className='w-full min-h-screen flex flex-col bg-[#f3f9fe]'>

			{/* Header */}
			<div className='bg-gradient-to-r from-blue-50 to-indigo-50 border-b border-gray-200 shadow-sm p-4 md:p-6'>
				<div className='max-w-[1600px] mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-4'>
					<div className='flex items-center gap-3 w-full md:w-auto'>
						<button
							onClick={() => setSelectedGroup(null)}
							className='p-2 hover:bg-white/70 rounded-xl transition-colors flex-shrink-0'
						>
							<ChevronLeft className='w-5 h-5 text-blue-600' />
						</button>
						<div className='w-9 h-9 bg-blue-600 rounded-xl flex items-center justify-center shadow-sm flex-shrink-0'>
							<GraduationCap className='w-5 h-5 text-white' />
						</div>
						<h1 className='text-lg md:text-xl font-bold text-gray-900'>Davomat jadvali</h1>
					</div>
					<div className='relative w-full md:w-64'>
						<select
							value={gid(selectedGroup)}
							onChange={e => {
								const g = groups.find(x => gid(x) === e.target.value)
								if (g) handleGroupClick(g)
							}}
							className='appearance-none bg-white border border-gray-200 rounded-xl px-4 py-2 pr-10 font-semibold text-sm md:text-base text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 w-full shadow-sm'
						>
							{groups.map(g => (
								<option key={gid(g)} value={gid(g)}>{g.name}</option>
							))}
						</select>
						<ChevronDown className='absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 pointer-events-none' />
					</div>
				</div>
			</div>

			<div className='flex-1 p-4 md:p-6 overflow-auto'>
				<div className='max-w-[1600px] mx-auto space-y-6'>

					{/* Stats */}
					<div className='grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4'>
						{[
							{ label: "Yo'nalish", value: selectedGroup.course || '—', sub: selectedGroup.name },
							{ label: 'Darslar', value: classDays.length, sub: 'bu oyda' },
							{ label: 'Vaqt', value: selectedGroup.start_time?.substring(0, 5) || '—', sub: `— ${selectedGroup.end_time?.substring(0, 5) || '—'}` },
							{ label: 'Kunlar', value: daysBadge(selectedGroup), sub: 'jadval', small: true },
						].map(({ label, value, sub, small }) => (
							<div key={label} className='bg-white rounded-2xl shadow-sm border border-gray-100 hover:shadow-md transition-all overflow-hidden'>
								<div className='bg-gradient-to-r from-blue-50 to-indigo-50 px-4 pt-3 pb-2 border-b border-gray-100'>
									<div className='text-xs text-blue-600 font-semibold uppercase tracking-wide'>{label}</div>
								</div>
								<div className='px-4 py-3'>
									<div className={`font-bold text-gray-900 mb-0.5 truncate ${small ? 'text-sm md:text-base' : 'text-xl md:text-2xl'}`}>{value}</div>
									<div className='text-xs text-gray-500 truncate'>{sub}</div>
								</div>
							</div>
						))}
					</div>

					{/* Month tabs */}
					<div className='overflow-x-auto -mx-4 px-4 md:mx-0 md:px-0'>
						<div className='flex gap-2 min-w-max'>
							{months.map((m, i) => (
								<button
									key={i}
									onClick={() => setSelectedMonth(m)}
									className={`px-4 md:px-5 py-2 rounded-xl font-medium whitespace-nowrap transition-all text-sm md:text-base border ${
										selectedMonth?.label === m.label
											? 'bg-blue-600 text-white shadow-md border-blue-600'
											: 'bg-[#f3f9fe] text-gray-700 border-gray-200 hover:border-blue-400 hover:bg-white'
									}`}
								>
									{m.label}
								</button>
							))}
						</div>
					</div>

					{/* Table */}
					{isLoading.attendance ? (
						<div className='flex items-center justify-center h-64 bg-white rounded-2xl'>
							<Loader2 className='w-8 h-8 animate-spin text-blue-600' />
						</div>
					) : (
						<div className='bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden'>
							<div className='overflow-auto max-h-[600px]'>
								<table className='w-full border-collapse min-w-[800px]'>
									<thead className='sticky top-0 z-10'>
										<tr className='bg-[#eaf3ff]'>
											<th className='sticky left-0 z-20 bg-[#eaf3ff] text-left px-4 py-4 font-semibold border-r border-[#c5deff] min-w-[200px] md:min-w-[280px]'>
												<div className='flex items-center gap-2 text-[#3F8CFF]'>
													<Users className='w-4 h-4' />
													<span className='text-sm md:text-base'>O'quvchilar</span>
												</div>
											</th>
											{classDays.map(d => (
												<th
													key={d.dateStr}
													className={`px-3 py-3 text-center min-w-[70px] border-r border-[#c5deff] last:border-r-0 ${d.isToday ? 'bg-[#d4e9ff]' : ''}`}
												>
													<div className='flex flex-col items-center gap-0.5'>
														<div className={`text-xs md:text-sm font-bold ${d.isToday ? 'text-blue-700' : 'text-[#3F8CFF]'}`}>
															{d.dateLabel}
														</div>
														<div className={`text-[9px] md:text-[10px] uppercase font-medium ${d.isToday ? 'text-blue-500' : 'text-[#3F8CFF]/70'}`}>
															{d.dayName}
														</div>
													</div>
												</th>
											))}
										</tr>
									</thead>
									<tbody>
										{students.map((s, i) => {
											const student = niceStudent(s)
											return (
												<tr
													key={sid(student)}
													className='border-b border-gray-100 hover:bg-[#eaf3ff]/30 transition-colors'
												>
													<td className='sticky left-0 bg-white z-10 px-4 py-3 border-r border-gray-100'>
														<div className='flex items-center gap-2 md:gap-3'>
															<span className='w-7 h-7 md:w-8 md:h-8 rounded-xl bg-blue-600 text-white text-xs md:text-sm flex items-center justify-center font-bold flex-shrink-0'>
																{i + 1}
															</span>
															<span className='font-medium text-gray-800 text-sm md:text-base line-clamp-1'>
																{student.name}
															</span>
														</div>
													</td>
													{classDays.map(d => {
														const key = attKey(gid(selectedGroup), sid(student), d.dateStr)
														const status = attendance[key]
														return (
															<td
																key={d.dateStr}
																className={`px-2 py-2 text-center relative border-r border-gray-50 last:border-r-0 ${d.isToday ? 'bg-[#eaf3ff]/40' : ''}`}
															>
																<button
																	onClick={() => setShowOptions(showOptions === key ? null : key)}
																	className={`w-9 h-9 md:w-10 md:h-10 rounded-xl flex items-center justify-center mx-auto transition-all hover:scale-110 active:scale-95 ${getStatusCls(status)}`}
																>
																	{status === 'present' && <Check className='w-4 h-4 md:w-5 md:h-5 stroke-[3]' />}
																	{status === 'absent' && <X className='w-4 h-4 md:w-5 md:h-5 stroke-[3]' />}
																</button>

																{showOptions === key && (
																	<div className='absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-[9999]'>
																		<div className='bg-white rounded-2xl shadow-2xl border border-gray-100 p-2 flex gap-2'>
																			<button
																				onClick={() => markAttendance(sid(student), d.dateStr, 'present')}
																				className='w-11 h-11 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl flex items-center justify-center transition-all active:scale-95 shadow-md shadow-emerald-200'
																			>
																				<Check className='w-5 h-5 stroke-[3]' />
																			</button>
																			<button
																				onClick={() => markAttendance(sid(student), d.dateStr, 'absent')}
																				className='w-11 h-11 bg-red-500 hover:bg-red-600 text-white rounded-xl flex items-center justify-center transition-all active:scale-95 shadow-md shadow-red-200'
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
											)
										})}
									</tbody>
								</table>
							</div>
						</div>
					)}
				</div>
			</div>

			{showOptions && (
				<div className='fixed inset-0 z-[9998] bg-black/5' onClick={() => setShowOptions(null)} />
			)}
		</div>
	)
}

export default Guruhlar