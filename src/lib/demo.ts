import type { CampusEvent } from '../types'

const at = (offset: number, h: number, m = 0) => {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  d.setHours(h, m, 0, 0)
  return d.toISOString()
}
const ev = (id: string, o: Partial<CampusEvent> & Pick<CampusEvent, 'title' | 'description' | 'club_name' | 'location'>, day: number, sh: number, eh: number): CampusEvent => ({
  id, club_id: `club-${id}`, status: 'published', background_color: '#e9f1ff', button_color: '#315ee8', created_by: 'demo',
  starts_at: at(day, sh), ends_at: at(day, eh), attendance_opens_at: at(day, sh - 1, 30), attendance_closes_at: at(day, eh, 30), ...o,
})

/** Sample data shown in preview mode (no Supabase credentials). */
export const demoEvents: CampusEvent[] = [
  ev('1', { title: 'Designing Your Future', description: 'A practical workshop on building a portfolio, finding internships and presenting your work with confidence.', club_name: 'Design Society', location: 'Innovation Hub, Room 204', background_color: '#e6edff', button_color: '#3552d9' }, 0, 14, 16),
  ev('2', { title: 'International Coffee Hour', description: 'Meet students from across campus, share stories and make new friends over coffee.', club_name: 'International Student Union', location: 'Student Lounge', background_color: '#ffeadb', button_color: '#c4561f' }, 0, 17, 18),
  ev('3', { title: 'Robotics Build Night', description: 'An open lab session for anyone curious about sensors, microcontrollers and autonomous systems.', club_name: 'Robotics Club', location: 'Engineering Lab 3', background_color: '#dcf3e8', button_color: '#14754f' }, 1, 11, 13),
  ev('4', { title: 'Careers in Software', description: 'An evening conversation with developers working across product, cloud and AI.', club_name: 'Computer Science Club', location: 'Main Auditorium', background_color: '#ece6ff', button_color: '#6b46c1' }, 3, 15, 17),
  ev('5', { title: 'Film Society Screening', description: 'This week’s screening has been moved to the spring term.', club_name: 'Film Society', location: 'Cinema Room', status: 'cancelled', background_color: '#fde4ea', button_color: '#b8325a' }, 4, 19, 21),
  ev('6', { title: 'Spring Hackathon Kick-off', description: 'Form teams, pick a challenge and meet your mentors before the 24-hour build.', club_name: 'Computer Science Club', location: 'Library Atrium', background_color: '#fff3c9', button_color: '#a87500' }, 8, 10, 12),
]
