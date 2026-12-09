import { getArcana } from '../../lib/catalog'
import { getSheet, getSheetCatalog } from '../../lib/sheets'
import { Load } from '../compendium/shared'
import SheetView from './SheetView'

export default function SheetPage({ characterId, isAdmin }: { characterId: string; isAdmin: boolean }) {
  return (
    <Load
      from={() => Promise.all([getSheet(characterId), getSheetCatalog(), getArcana()])}
      error="No se pudo abrir la ficha."
    >
      {([sheet, catalog, arcana]) =>
        sheet ? (
          <>
            {isAdmin && (
              <a className="button start" href={`#/importar/${characterId}`}>Corregir ficha</a>
            )}
            <SheetView
              name={sheet.characters.name}
              avatarUrl={sheet.characters.avatar_url}
              sheet={sheet.data}
              catalog={catalog}
              arcana={arcana}
            />
          </>
        ) : (
          <p className="panel">Este personaje todavía no tiene la ficha importada.</p>
        )
      }
    </Load>
  )
}
