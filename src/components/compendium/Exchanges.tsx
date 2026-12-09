import { getLevelCosts, getSpecializations, getTalents } from '../../lib/catalog'
import TalentList from './TalentList'
import { Entry, Load } from './shared'

const CATEGORIES: Record<string, string> = {
  attribute: 'Atributo',
  skill: 'Habilidad',
  art: 'Arte',
  general_background: 'Trasfondo general',
  specific_background: 'Trasfondo específico',
  advantage: 'Ventaja',
}

export default function Exchanges() {
  return (
    <>
      <h3>Coste acumulado por nivel</h3>
      <Load from={getLevelCosts}>
        {(costs) => (
          <dl className="formulas">
            {Object.entries(CATEGORIES).map(([category, label]) => (
              <div key={category}>
                <dt>{label}</dt>
                <dd>
                  {costs
                    .filter((c) => c.category === category && c.level > 0)
                    .map((c) => `${c.level}: ${c.total_cost}`)
                    .join(' · ')}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </Load>

      <h3>Especializaciones</h3>
      <p className="subtitle">La primera cuesta 150 grageas y cada nueva, 150 más que la anterior.</p>
      <Load from={getSpecializations}>
        {(specializations) =>
          specializations.map((s) => (
            <Entry key={s.name} title={s.name}>
              {[...s.levels]
                .sort((a, b) => a.level - b.level)
                .map((l) => (
                  <p key={l.level}>
                    <strong>{l.level}.</strong> {l.description}
                  </p>
                ))}
            </Entry>
          ))
        }
      </Load>

      <Load from={getTalents}>
        {(talents) =>
          [...new Set(talents.map((t) => t.group_name))].map((group) => (
            <section key={group}>
              <h3>{group}</h3>
              <TalentList talents={talents.filter((t) => t.group_name === group)} />
            </section>
          ))
        }
      </Load>
    </>
  )
}
