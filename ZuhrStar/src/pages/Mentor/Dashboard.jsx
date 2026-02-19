import React, { useState, useEffect } from 'react'
import { useSelector } from 'react-redux'

const Dashboard = () => {
	const [studentsCount, setStudentsCount] = useState(0)
	const [groupsCount, setGroupsCount] = useState(0)
	const [loading, setLoading] = useState(true)
	const [studentsData, setStudentsData] = useState([])
	const [studentsLoading, setStudentsLoading] = useState(true)
	const [groupsData, setGroupsData] = useState([])
	const [filteredGroups, setFilteredGroups] = useState([])
	const [selectedGroup, setSelectedGroup] = useState(null)
	const [isModalOpen, setIsModalOpen] = useState(false)
	const [salaries, setSalaries] = useState(0)

	const AUTH_TOKEN = useSelector(state => state.auth.accessToken)
	const currentUser = useSelector(state => state.auth.user)
	const BASE_URL = 'https://zuhr-star-production.up.railway.app/api'

	const teacherName = currentUser?.fullName || currentUser?.name || ''
	const teacherFirstName = teacherName.split(' ')[0] || ''

	useEffect(() => {
		const fetchData = async () => {
			try {
				setLoading(true)
				setStudentsLoading(true)

				const [groupsResponse, studentsResponse, salariesResponse] =
					await Promise.all([
						fetch(`${BASE_URL}/groups`, {
							method: 'GET',
							headers: {
								Authorization: `Bearer ${AUTH_TOKEN}`,
								'Content-Type': 'application/json',
							},
						}),
						fetch(`${BASE_URL}/students`, {
							method: 'GET',
							headers: {
								Authorization: `Bearer ${AUTH_TOKEN}`,
								'Content-Type': 'application/json',
							},
						}),
						fetch(`${BASE_URL}/salaries`, {
							method: 'GET',
							headers: {
								Authorization: `Bearer ${AUTH_TOKEN}`,
								'Content-Type': 'application/json',
							},
						}),
					])

				if (!groupsResponse.ok || !studentsResponse.ok || !salariesResponse.ok) {
					throw new Error("API dan ma'lumot olishda xatolik")
				}

				const [groupsDataResponse, studentsDataResponse, salariesData] =
					await Promise.all([
						groupsResponse.json(),
						studentsResponse.json(),
						salariesResponse.json(),
					])

				console.log("=== API MA'LUMOTLARI ===")
				console.log('Groups:', groupsDataResponse)
				console.log('Students:', studentsDataResponse)
				console.log('Salaries:', salariesData)

				setGroupsData(groupsDataResponse)

				const myGroups = teacherName
					? groupsDataResponse.filter(group => group.teacher_fullName === teacherName)
					: groupsDataResponse

				console.log('Mening guruhlarim:', myGroups)

				setFilteredGroups(myGroups)
				setGroupsCount(myGroups.length)

				let totalStudents = 0
				myGroups.forEach(group => {
					if (group.students && Array.isArray(group.students)) {
						totalStudents += group.students.length
					}
				})
				setStudentsCount(totalStudents)
				setStudentsData(studentsDataResponse)

				if (Array.isArray(salariesData) && salariesData.length > 0) {
					setSalaries(salariesData[0].amount || 0)
				} else if (salariesData.amount) {
					setSalaries(salariesData.amount)
				}
			} catch (error) {
				console.error('API xatoligi:', error)
				setStudentsCount(0)
				setGroupsCount(0)
				setStudentsData([])
				setGroupsData([])
				setFilteredGroups([])
				setSalaries(0)
			} finally {
				setLoading(false)
				setStudentsLoading(false)
			}
		}

		fetchData()
	}, [AUTH_TOKEN, teacherName])

	const getMyStudents = () => {
		if (!Array.isArray(filteredGroups) || !Array.isArray(studentsData)) return []
		const myStudentIds = []
		filteredGroups.forEach(group => {
			if (group.students && Array.isArray(group.students)) {
				myStudentIds.push(...group.students)
			}
		})
		return studentsData.filter(student => myStudentIds.includes(student._id))
	}

	const isExcellentStudent = student => {
		if (!student) return false
		const note = (student.note || '').toLowerCase().trim()
		const excellentKeywords = ['отличник', 'otlichnik', 'excellent', "a'lo", 'alo', '5', 'five']
		return excellentKeywords.some(keyword => note.includes(keyword))
	}

	const getStudentsStats = () => {
		const myStudents = getMyStudents()
		if (myStudents.length === 0) return { excellent: 0, others: 0, total: 0, excellentPercentage: 0 }
		const excellent = myStudents.filter(isExcellentStudent).length
		const others = myStudents.length - excellent
		const total = myStudents.length
		const excellentPercentage = total > 0 ? (excellent / total) * 100 : 0
		return { excellent, others, total, excellentPercentage }
	}

	const { excellent, others, total, excellentPercentage } = getStudentsStats()

	const openGroupModal = group => { setSelectedGroup(group); setIsModalOpen(true) }
	const closeModal = () => { setIsModalOpen(false); setSelectedGroup(null) }

	// ── Icons ──
	const IconStudents = () => (
		<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
			<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>
			<path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
		</svg>
	)
	const IconGroup = () => (
		<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
			<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8m-4-4v4"/>
		</svg>
	)
	const IconSalary = () => (
		<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
			<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>
		</svg>
	)
	const IconClock = () => (
		<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
			<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
		</svg>
	)
	const IconPeople = () => (
		<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
			<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>
			<path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
		</svg>
	)
	const IconDots = () => (
		<svg width="18" height="18" viewBox="0 0 24 24" fill="#b0bac5">
			<circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/>
		</svg>
	)
	const IconClose = () => (
		<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
			<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
		</svg>
	)

	const card = {
		backgroundColor: '#ffffff',
		borderRadius: '20px',
		boxShadow: '0 2px 12px rgba(63,140,255,0.06)',
		border: '1px solid rgba(63,140,255,0.09)',
	}

	const iconBox = {
		width: '44px', height: '44px',
		backgroundColor: '#eaf3ff',
		color: '#3F8CFF',
		borderRadius: '14px',
		display: 'flex', alignItems: 'center', justifyContent: 'center',
		flexShrink: 0,
	}

	const myStudents = getMyStudents()
	const excellentStudents = myStudents.filter(isExcellentStudent)

	return (
		<div style={{ backgroundColor: '#eef4fb', minHeight: '100vh', padding: '32px 28px', fontFamily: "'Inter', 'Segoe UI', sans-serif" }}>

			{/* Header */}
			<div style={{ marginBottom: '28px' }}>
				<h1 style={{ fontSize: '28px', fontWeight: '700', color: '#1a2435', margin: 0, letterSpacing: '-0.3px' }}>
					Salom, {teacherFirstName} 👋
				</h1>
				<p style={{ color: '#7D8592', fontSize: '14px', margin: '5px 0 0' }}>Bugungi statistikangiz</p>
			</div>

			{/* Stats */}
			<div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '18px', marginBottom: '22px' }}>
				{[
					{ label: "O'quvchilar",  value: loading ? '—' : studentsCount,                      Icon: IconStudents },
					{ label: 'Guruhlar',     value: loading ? '—' : groupsCount,                        Icon: IconGroup   },
					{ label: 'Oylik ish haqi', value: loading ? '—' : `${salaries.toLocaleString()} so'm`, Icon: IconSalary  },
				].map(({ label, value, Icon }, i) => (
					<div key={i} style={{ ...card, padding: '22px 24px' }}>
						<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
							<div>
								<p style={{ color: '#7D8592', fontSize: '13px', fontWeight: '500', margin: '0 0 8px' }}>{label}</p>
								<p style={{ color: '#1a2435', fontSize: '34px', fontWeight: '700', margin: '0 0 6px', letterSpacing: '-0.5px' }}>{value}</p>
							</div>
							<div style={iconBox}><Icon /></div>
						</div>
						<div style={{ height: '4px', backgroundColor: '#eaf3ff', borderRadius: '99px', marginTop: '14px' }}>
							<div style={{ height: '4px', backgroundColor: '#3F8CFF', borderRadius: '99px', width: `${40 + i * 18}%` }} />
						</div>
					</div>
				))}
			</div>

			{/* Middle */}
			<div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: '18px', marginBottom: '22px' }}>

				{/* Top Students */}
				<div style={{ ...card, padding: '24px' }}>
					<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
						<h2 style={{ color: '#1a2435', fontSize: '17px', fontWeight: '700', margin: 0 }}>Eng zo'r o'quvchilar</h2>
						<span style={{ cursor: 'pointer' }}><IconDots /></span>
					</div>
					{studentsLoading ? (
						<div style={{ textAlign: 'center', padding: '32px', color: '#7D8592', fontSize: '14px' }}>Yuklanmoqda...</div>
					) : excellentStudents.length === 0 ? (
						<div style={{ textAlign: 'center', padding: '32px' }}>
							<div style={{ fontSize: '36px', marginBottom: '10px' }}>🎓</div>
							<p style={{ color: '#7D8592', fontSize: '14px', margin: 0 }}>Hozircha "Отличник" statusidagi o'quvchilar yo'q</p>
							<p style={{ color: '#b0bac5', fontSize: '12px', marginTop: '4px' }}>Jami {myStudents.length} ta o'quvchi mavjud</p>
						</div>
					) : (
						<div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: '12px' }}>
							{excellentStudents.slice(0, 8).map((student, index) => (
								<div
									key={student._id || index}
									style={{ backgroundColor: '#f8fbff', border: '1px solid #edf3ff', borderRadius: '16px', padding: '16px 12px', textAlign: 'center', transition: 'box-shadow 0.2s' }}
									onMouseEnter={e => e.currentTarget.style.boxShadow = '0 4px 16px rgba(63,140,255,0.13)'}
									onMouseLeave={e => e.currentTarget.style.boxShadow = 'none'}
								>
									<div style={{ width: '46px', height: '46px', backgroundColor: '#eaf3ff', color: '#3F8CFF', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 10px', fontSize: '16px', fontWeight: '700' }}>
										{student.name ? student.name.charAt(0).toUpperCase() : '?'}
									</div>
									<p style={{ color: '#1a2435', fontWeight: '600', fontSize: '13px', margin: '0 0 1px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
										{student.name || '—'}
									</p>
									<p style={{ color: '#7D8592', fontSize: '11px', margin: '0 0 9px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
										{student.surname || ''}
									</p>
									<span style={{ display: 'inline-block', padding: '3px 10px', backgroundColor: '#eaf3ff', color: '#3F8CFF', borderRadius: '99px', fontSize: '11px', fontWeight: '500' }}>
										{student.note || 'Отличник'}
									</span>
								</div>
							))}
						</div>
					)}
				</div>

				{/* Performance */}
				<div style={{ ...card, padding: '24px' }}>
					<h2 style={{ color: '#1a2435', fontSize: '17px', fontWeight: '700', margin: '0 0 22px' }}>O'quvchilarning natijalari</h2>
					{studentsLoading ? (
						<div style={{ textAlign: 'center', padding: '32px', color: '#7D8592', fontSize: '14px' }}>Yuklanmoqda...</div>
					) : (
						<div>
							<div style={{ marginBottom: '16px' }}>
								<div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '7px' }}>
									<span style={{ fontSize: '13px', fontWeight: '600', color: '#1a2435' }}>A'lo o'quvchilar</span>
									<span style={{ fontSize: '13px', fontWeight: '700', color: '#3F8CFF' }}>{excellentPercentage.toFixed(0)}%</span>
								</div>
								<div style={{ height: '8px', backgroundColor: '#eaf3ff', borderRadius: '99px', overflow: 'hidden' }}>
									<div style={{ height: '8px', background: 'linear-gradient(90deg,#3F8CFF,#6aaeff)', borderRadius: '99px', width: `${excellentPercentage}%`, transition: 'width 1s ease' }} />
								</div>
							</div>
							<div style={{ marginBottom: '22px' }}>
								<div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '7px' }}>
									<span style={{ fontSize: '13px', fontWeight: '600', color: '#1a2435' }}>Boshqalar</span>
									<span style={{ fontSize: '13px', fontWeight: '700', color: '#f87171' }}>{total > 0 ? (100 - excellentPercentage).toFixed(0) : 0}%</span>
								</div>
								<div style={{ height: '8px', backgroundColor: '#fff0f0', borderRadius: '99px', overflow: 'hidden' }}>
									<div style={{ height: '8px', background: 'linear-gradient(90deg,#f87171,#fca5a5)', borderRadius: '99px', width: `${total > 0 ? 100 - excellentPercentage : 0}%`, transition: 'width 1s ease' }} />
								</div>
							</div>
							<div style={{ display: 'flex', gap: '10px', marginBottom: '18px' }}>
								<div style={{ flex: 1, backgroundColor: '#eaf3ff', borderRadius: '14px', padding: '14px', textAlign: 'center' }}>
									<p style={{ color: '#3F8CFF', fontSize: '24px', fontWeight: '700', margin: '0 0 2px' }}>{excellent}</p>
									<p style={{ color: '#7D8592', fontSize: '11px', margin: 0 }}>Отличник</p>
								</div>
								<div style={{ flex: 1, backgroundColor: '#fff4f4', borderRadius: '14px', padding: '14px', textAlign: 'center' }}>
									<p style={{ color: '#f87171', fontSize: '24px', fontWeight: '700', margin: '0 0 2px' }}>{others}</p>
									<p style={{ color: '#7D8592', fontSize: '11px', margin: 0 }}>Boshqalar</p>
								</div>
							</div>
							{total > 0 && (
								<div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap' }}>
									{myStudents.slice(0, 12).map((s, i) => (
										<div key={i} title={s.name} style={{ width: '24px', height: '24px', borderRadius: '50%', backgroundColor: isExcellentStudent(s) ? '#3F8CFF' : '#dde6f5', color: isExcellentStudent(s) ? '#fff' : '#7D8592', fontSize: '9px', fontWeight: '700', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1.5px solid #fff', marginLeft: i > 0 ? '-5px' : '0', zIndex: 12 - i, position: 'relative' }}>
											{s.name ? s.name.charAt(0).toUpperCase() : '?'}
										</div>
									))}
									{total > 12 && <span style={{ color: '#7D8592', fontSize: '11px', marginLeft: '8px' }}>+{total - 12}</span>}
								</div>
							)}
							{total === 0 && <p style={{ color: '#b0bac5', fontSize: '13px', textAlign: 'center', marginTop: '8px' }}>O'quvchilar ma'lumoti yo'q</p>}
						</div>
					)}
				</div>
			</div>

			{/* Groups */}
			<div style={{ ...card, padding: '24px' }}>
				<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
					<h2 style={{ color: '#1a2435', fontSize: '17px', fontWeight: '700', margin: 0 }}>
						Guruhlar <span style={{ color: '#7D8592', fontWeight: '400', fontSize: '15px' }}>({filteredGroups.length})</span>
					</h2>
					<span style={{ cursor: 'pointer' }}><IconDots /></span>
				</div>

				{loading ? (
					<div style={{ textAlign: 'center', padding: '32px', color: '#7D8592', fontSize: '14px' }}>Yuklanmoqda...</div>
				) : filteredGroups.length === 0 ? (
					<div style={{ textAlign: 'center', padding: '32px', color: '#7D8592' }}>Hozircha guruhlar topilmadi</div>
				) : (
					<div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '14px' }}>
						{filteredGroups.map((group, index) => {
							const studentCount = group.students?.length || 0
							const fillPct = Math.min((studentCount / 20) * 100, 100)
							return (
								<div
									key={group._id || index}
									onClick={() => openGroupModal(group)}
									style={{ backgroundColor: '#f8fbff', border: '1px solid #edf3ff', borderRadius: '18px', padding: '18px', cursor: 'pointer', transition: 'box-shadow 0.2s, transform 0.2s' }}
									onMouseEnter={e => { e.currentTarget.style.boxShadow = '0 6px 20px rgba(63,140,255,0.12)'; e.currentTarget.style.transform = 'translateY(-2px)' }}
									onMouseLeave={e => { e.currentTarget.style.boxShadow = 'none'; e.currentTarget.style.transform = 'translateY(0)' }}
								>
									<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
										<div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
											<div style={{ width: '36px', height: '36px', backgroundColor: '#eaf3ff', color: '#3F8CFF', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
												<IconPeople />
											</div>
											<div>
												<p style={{ color: '#1a2435', fontWeight: '700', fontSize: '14px', margin: 0 }}>{group.name || "Noma'lum"}</p>
												<p style={{ color: '#7D8592', fontSize: '11px', margin: '1px 0 0' }}>{group.course || ''}</p>
											</div>
										</div>
										<span style={{ display: 'inline-flex', alignItems: 'center', padding: '4px 12px', backgroundColor: group.status === 'active' ? '#eaf3ff' : '#f3f4f6', color: group.status === 'active' ? '#3F8CFF' : '#9ca3af', borderRadius: '99px', fontSize: '12px', fontWeight: '500' }}>
											{group.status === 'active' ? 'Faol' : 'Nofaol'}
										</span>
									</div>
									<div style={{ display: 'flex', flexDirection: 'column', gap: '5px', marginBottom: '12px' }}>
										<div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#7D8592', fontSize: '12px' }}>
											<IconClock /><span>{group.start_time || '—'} - {group.end_time || '—'}</span>
										</div>
										<div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#7D8592', fontSize: '12px' }}>
											<IconPeople /><span>{studentCount} o'quvchi</span>
										</div>
									</div>
									<div style={{ height: '4px', backgroundColor: '#ddeeff', borderRadius: '99px', marginBottom: '10px' }}>
										<div style={{ height: '4px', background: 'linear-gradient(90deg,#3F8CFF,#6aaeff)', borderRadius: '99px', width: `${fillPct}%` }} />
									</div>
									<div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
										<div style={{ display: 'flex', alignItems: 'center', gap: '5px', color: '#7D8592', fontSize: '11px' }}>
											{group.branch && <>
												<span style={{ width: '6px', height: '6px', backgroundColor: group.status === 'active' ? '#3F8CFF' : '#9ca3af', borderRadius: '50%', display: 'inline-block' }} />
												{group.branch}
											</>}
										</div>
										<span style={{ cursor: 'pointer' }}><IconDots /></span>
									</div>
								</div>
							)
						})}
					</div>
				)}
			</div>

			{/* Modal */}
			{isModalOpen && selectedGroup && (
				<div onClick={closeModal} style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15,30,60,0.25)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50, padding: '16px' }}>
					<div onClick={e => e.stopPropagation()} style={{ backgroundColor: '#ffffff', borderRadius: '24px', padding: '32px', maxWidth: '600px', width: '100%', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 24px 60px rgba(63,140,255,0.14)', border: '1px solid #eaf3ff' }}>
						<div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px', paddingBottom: '20px', borderBottom: '1px solid #f0f6ff' }}>
							<div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
								<div style={{ width: '50px', height: '50px', backgroundColor: '#eaf3ff', color: '#3F8CFF', borderRadius: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
									<IconGroup />
								</div>
								<div>
									<h2 style={{ color: '#1a2435', fontSize: '20px', fontWeight: '700', margin: 0 }}>{selectedGroup.name}</h2>
									<p style={{ color: '#7D8592', fontSize: '13px', margin: '2px 0 0' }}>{selectedGroup.course}</p>
								</div>
							</div>
							<button onClick={closeModal} style={{ width: '36px', height: '36px', borderRadius: '10px', border: '1px solid #eaf3ff', backgroundColor: '#f8fbff', color: '#7D8592', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
								<IconClose />
							</button>
						</div>
						<div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '24px' }}>
							{[
								{ label: "O'qituvchi", value: selectedGroup.teacher_fullName || '—', bg: '#f0f7ff' },
								{ label: 'Filial',     value: selectedGroup.branch || '—',               bg: '#f0fdf4' },
								{ label: 'Dars vaqti', value: `${selectedGroup.start_time || '—'} – ${selectedGroup.end_time || '—'}`, bg: '#fff8f0' },
								{ label: 'Holat',      value: selectedGroup.status === 'active' ? 'Faol' : 'Nofaol', bg: selectedGroup.status === 'active' ? '#f0fdf4' : '#f9fafb' },
							].map((item, i) => (
								<div key={i} style={{ backgroundColor: item.bg, borderRadius: '14px', padding: '16px' }}>
									<p style={{ color: '#7D8592', fontSize: '11px', fontWeight: '500', margin: '0 0 4px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{item.label}</p>
									<p style={{ color: '#1a2435', fontSize: '14px', fontWeight: '600', margin: 0 }}>{item.value}</p>
								</div>
							))}
						</div>
						{selectedGroup.students && selectedGroup.students.length > 0 && (
							<div>
								<h3 style={{ color: '#1a2435', fontSize: '15px', fontWeight: '700', margin: '0 0 12px' }}>O'quvchilar ({selectedGroup.students.length})</h3>
								<div style={{ maxHeight: '220px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
									{selectedGroup.students.map((studentId, index) => {
										const studentInfo = studentsData.find(s => s._id === studentId)
										return (
											<div key={studentId || index} style={{ backgroundColor: '#f8fbff', border: '1px solid #eaf3ff', borderRadius: '12px', padding: '12px 14px', display: 'flex', alignItems: 'center', gap: '12px' }}>
												<div style={{ width: '34px', height: '34px', backgroundColor: '#eaf3ff', color: '#3F8CFF', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '13px', fontWeight: '700', flexShrink: 0 }}>
													{studentInfo?.name ? studentInfo.name.charAt(0).toUpperCase() : index + 1}
												</div>
												<div style={{ flex: 1, minWidth: 0 }}>
													<p style={{ color: '#1a2435', fontSize: '13px', fontWeight: '600', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
														{studentInfo ? `${studentInfo.name || ''} ${studentInfo.surname || ''}`.trim() : `O'quvchi ${index + 1}`}
													</p>
													<p style={{ color: '#7D8592', fontSize: '11px', margin: '1px 0 0' }}>
														📱 {studentInfo?.student_phone?.trim() || "Telefon yo'q"}
													</p>
												</div>
											</div>
										)
									})}
								</div>
							</div>
						)}
						<div style={{ marginTop: '24px', display: 'flex', justifyContent: 'flex-end' }}>
							<button
								onClick={closeModal}
								style={{ padding: '10px 24px', backgroundColor: '#eaf3ff', color: '#3F8CFF', border: 'none', borderRadius: '12px', fontSize: '14px', fontWeight: '600', cursor: 'pointer' }}
								onMouseEnter={e => e.currentTarget.style.backgroundColor = '#d6eaff'}
								onMouseLeave={e => e.currentTarget.style.backgroundColor = '#eaf3ff'}
							>Yopish</button>
						</div>
					</div>
				</div>
			)}
		</div>
	)
}

export default Dashboard