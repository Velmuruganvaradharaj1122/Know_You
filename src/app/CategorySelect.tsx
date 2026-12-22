import { categories } from '../storage/types'

export function CategorySelect({ value, onChange, includeAll = false }: { value: string; onChange: (value: string) => void; includeAll?: boolean }) {
  return <select value={value} onChange={event => onChange(event.target.value)}>
    {includeAll && <option value="All">All topics</option>}
    {categories.map(item => <option key={item} value={item}>{item}</option>)}
  </select>
}

