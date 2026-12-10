export type Role = 'student' | 'manager' | 'admin_a' | 'admin_b'
export type EventStatus = 'draft' | 'published' | 'cancelled' | 'completed'
export type AttendanceStatus = 'pending' | 'approved' | 'rejected'

export interface Profile { id: string; first_name: string; last_name: string; email: string; role: Role }

export interface CampusEvent {
  id: string
  title: string
  description: string
  club_id: string | null
  club_name?: string
  location: string
  starts_at: string
  ends_at: string
  attendance_opens_at: string
  attendance_closes_at: string
  status: EventStatus
  background_color: string
  button_color: string
  created_by: string
}

export interface Club { id: string; name: string; active: boolean }
export type MembershipClub = Pick<Club, 'id' | 'name'>

export interface Submission {
  id: string
  event_id: string
  user_id: string
  status: AttendanceStatus
  submitted_at: string
  profile?: { first_name: string; last_name: string; email: string } | null
}

export interface ManagerRow extends Profile {
  club_memberships?: Array<{ active: boolean; club?: { name: string } | null }>
}

export type View = 'events' | 'dashboard' | 'admin'
