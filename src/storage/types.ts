export type Category = 'Phones' | 'Cars' | 'Buildings' | 'Properties' | 'Technology' | 'Other'
export type ChatRoom = 'General' | Category

export interface ChatMessage {
  id: string
  room: ChatRoom
  body: string
  author: string
  createdAt: string
  local?: boolean
  cityObjectId?: string
  cityObjectName?: string
  cityObjectType?: 'car' | 'building'
}

export interface Question {
  id: string
  title: string
  body: string
  category: Category
  author: string
  createdAt: string
  cityObjectId?: string
  cityObjectName?: string
}

export interface Reply {
  id: string
  questionId: string
  body: string
  author: string
  createdAt: string
}

export interface Asset {
  id: string
  title: string
  category: Category
  description: string
  experience: string
  technology: string
  createdAt: string
  updatedAt: string
  buildingId?: string
}

export type BuildingKind = 'Home' | 'Apartment' | 'Office' | 'Shop' | 'Park' | 'Tower' | 'Warehouse' | 'Stadium'

export interface CityBuilding {
  id: string
  plotX: number
  plotZ: number
  kind: BuildingKind
  name: string
  description: string
  experience: string
  technology: string
}

export interface CityCar {
  id: string
  name: string
  color: string
  description: string
  experience: string
  technology: string
}

export interface CityState {
  buildings: CityBuilding[]
  cars: CityCar[]
  layoutVersion?: number
}

export interface Profile {
  name: string
}

export interface AppData {
  profile: Profile
  questions: Question[]
  replies: Reply[]
  messages: ChatMessage[]
  assets: Asset[]
  city: CityState
}

export const categories: Category[] = ['Phones', 'Cars', 'Buildings', 'Properties', 'Technology', 'Other']
export const starterCity: CityState = {
  buildings: [
    { id: 'starter-hall', plotX: 0, plotZ: 0, kind: 'Office', name: 'Civic Center', description: 'The center of your new city.', experience: '', technology: '' },
    { id: 'starter-homes', plotX: -16, plotZ: 0, kind: 'Apartment', name: 'Riverside Homes', description: 'A place for people to live.', experience: '', technology: '' },
    { id: 'starter-market', plotX: 8, plotZ: -8, kind: 'Shop', name: 'Corner Market', description: 'A small place to meet and trade.', experience: '', technology: '' },
    { id: 'starter-park', plotX: -8, plotZ: 8, kind: 'Park', name: 'Green Square', description: 'A quiet space for the city.', experience: '', technology: '' },
    { id: 'starter-tower', plotX: 0, plotZ: -16, kind: 'Tower', name: 'Harbor Tower', description: 'A landmark overlooking the waterfront.', experience: '', technology: '' },
    { id: 'starter-offices', plotX: 8, plotZ: 0, kind: 'Office', name: 'Innovation House', description: 'A workplace for ideas and technology.', experience: '', technology: '' },
    { id: 'starter-brick', plotX: -8, plotZ: -8, kind: 'Apartment', name: 'Old Town Flats', description: 'Brick homes beside the market street.', experience: '', technology: '' },
    { id: 'starter-stadium', plotX: 16, plotZ: -16, kind: 'Stadium', name: 'City Sports Ground', description: 'A field for games and community events.', experience: '', technology: '' },
    { id: 'starter-cottages', plotX: -16, plotZ: 16, kind: 'Home', name: 'Canal Cottages', description: 'Small homes close to the water.', experience: '', technology: '' },
    { id: 'starter-warehouse', plotX: 16, plotZ: 8, kind: 'Warehouse', name: 'River Works', description: 'A practical space for making and storing things.', experience: '', technology: '' },
    { id: 'starter-shop2', plotX: 0, plotZ: 16, kind: 'Shop', name: 'South Arcade', description: 'A row of local shops.', experience: '', technology: '' },
    { id: 'starter-park2', plotX: 16, plotZ: 16, kind: 'Park', name: 'Garden Walk', description: 'Trees and paths beside the road.', experience: '', technology: '' },
    { id: 'starter-home2', plotX: 8, plotZ: 16, kind: 'Home', name: 'Maple House', description: 'A home with a garden.', experience: '', technology: '' },
    { id: 'starter-tower2', plotX: 16, plotZ: 0, kind: 'Tower', name: 'Blue Line Tower', description: 'A tall commercial building.', experience: '', technology: '' },
  ],
  cars: [
    { id: 'starter-car-1', name: 'City car', color: '#e7b85e', description: 'A car moving around the city.', experience: '', technology: '' },
    { id: 'starter-car-2', name: 'Blue car', color: '#74b8c1', description: 'Another car on the road.', experience: '', technology: '' },
  ],
  layoutVersion: 2,
}

export const emptyData: AppData = { profile: { name: '' }, questions: [], replies: [], messages: [], assets: [], city: starterCity }

export function normalizeData(data: Omit<AppData, 'city' | 'messages'> & { city?: CityState; messages?: ChatMessage[] }): AppData {
  const messages = Array.isArray(data.messages) ? data.messages : (data.questions ?? []).flatMap(question => [
    { id: `old-question-${question.id}`, room: question.category, body: `${question.title}\n${question.body}`, author: question.author, createdAt: question.createdAt, cityObjectId: question.cityObjectId, cityObjectName: question.cityObjectName, cityObjectType: question.category === 'Cars' ? 'car' as const : 'building' as const },
    ...(data.replies ?? []).filter(reply => reply.questionId === question.id).map(reply => ({ id: `old-reply-${reply.id}`, room: question.category, body: reply.body, author: reply.author, createdAt: reply.createdAt, cityObjectId: question.cityObjectId, cityObjectName: question.cityObjectName, cityObjectType: question.category === 'Cars' ? 'car' as const : 'building' as const })),
  ])
  if (!data.city || !Array.isArray(data.city.buildings) || !Array.isArray(data.city.cars)) return { ...data, messages, city: structuredClone(starterCity) }
  if ((data.city.layoutVersion ?? 1) >= 2) return { ...data, messages, city: data.city }
  const occupied = new Set(data.city.buildings.map(item => `${item.plotX},${item.plotZ}`))
  const additions = starterCity.buildings.filter(item => !data.city!.buildings.some(existing => existing.id === item.id) && !occupied.has(`${item.plotX},${item.plotZ}`) && !['starter-hall', 'starter-homes', 'starter-market', 'starter-park'].includes(item.id))
  return { ...data, messages, city: { ...data.city, buildings: [...data.city.buildings, ...additions], layoutVersion: 2 } }
}
