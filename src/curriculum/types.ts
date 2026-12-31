import type { LucideIcon } from 'lucide-react'
export type Param = [
  name: string,
  min: number,
  max: number,
  initial: number,
  unit?: string,
  step?: number,
]
export interface Lesson {
  group: number
  icon: LucideIcon
  name: string
  short?: string
  en: string
  desc: string
  control: string
  params: Param[]
  theory: [string, string, string][]
  task: string
  quiz: [string, string[], number, string]
}
