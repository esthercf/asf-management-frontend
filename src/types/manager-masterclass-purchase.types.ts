import { TshirtEnum } from "../enums/user.enum"

export enum PurchaseStatusEnum {
  PENDING = 'pending',
  SCHEDULED = 'scheduled',
  CANCELLED = 'cancelled',
}
export interface MasterclassPurchaseDto {
  _id: string
  studentId?: string
  studentRawName: string
  studentEmail: string
  activityId?: string
  teacherRawName?: string
  teacherEmail?: string
  date?: string
  hour?: number
  minutes?: number
  status: PurchaseStatusEnum
  purchasedAt: string
  price?: number
  currency?: string
  orderReference?: string
  comments?: string
  tshirtEnum: TshirtEnum | undefined
  /** Where its masterclass is now (list only); date/hour/minutes above = what it was sold for */
  currentSlot?: { teacherRawName: string; teacherEmail?: string; date: string; hour: number; minutes: number }
}

export interface CreateMasterclassPurchaseDto {
  studentRawName: string
  studentEmail: string
  activityId?: string
  teacherRawName?: string
  teacherEmail?: string
  date?: string
  hour?: number
  minutes?: number
  status?: PurchaseStatusEnum
  purchasedAt?: string
  price?: number
  currency?: string
  orderReference?: string
  comments?: string
  tshirtEnum?: TshirtEnum
}

export interface UpdateMasterclassPurchaseDto {
  activityId?: string
  status?: PurchaseStatusEnum
  price?: number
  currency?: string
  comments?: string
  /** Sets the student of a line that has none (once) */
  studentId?: string
}

export interface GetMasterclassPurchasesFilterDto {
  studentId?: string
  activityId?: string
  status?: PurchaseStatusEnum
  unassignedOnly?: boolean
  /** One search box: student, teacher, order code or comments */
  search?: string
  page?: number
  limit?: number
}