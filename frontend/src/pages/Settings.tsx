import { themes, sorts, type Preferences } from '../types/feedback'
import { usePreferences } from '../hooks/preferences'
import { PageHeader, Select } from '../components/Controls'
import { Card } from '../components/ui/card'
export default function Settings() {
  const { prefs, update } = usePreferences()
  const save = (patch: Partial<Preferences>) => update({ prefs: { ...prefs, ...patch } })
  return (
    <>
      <PageHeader title="Settings" description="Preferences are saved in this browser." />
      <Card className="form space-y-5">
        <label>
          Theme
          <Select
            label="Theme"
            options={themes}
            value={prefs.theme}
            onChange={(v) => save({ theme: v as Preferences['theme'] })}
          />
        </label>
        <label>
          Default sorting
          <Select
            label="Default sorting"
            options={sorts}
            value={prefs.sort}
            onChange={(v) => save({ sort: v as Preferences['sort'] })}
          />
        </label>
        <label>
          Rows per page
          <Select
            label="Rows per page"
            options={['5', '10', '20', '50']}
            value={String(prefs.size)}
            onChange={(v) => save({ size: Number(v) })}
          />
        </label>
      </Card>
    </>
  )
}
