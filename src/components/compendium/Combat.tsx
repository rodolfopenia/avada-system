import { getLifeStages, getTalents } from '../../lib/catalog'
import { COMBAT_FORMULAS, DIFFICULTIES } from '../../lib/rules'
import TalentList from './TalentList'
import { ForumRules, Load } from './shared'

export default function Combat() {
  return (
    <>
      <ForumRules slug="rolls" />
      <ForumRules slug="combat" />

      <h3>Fórmulas</h3>
      <dl className="formulas">
        {COMBAT_FORMULAS.map(([name, formula]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{formula}</dd>
          </div>
        ))}
      </dl>

      <h3>Dificultades</h3>
      <p>{DIFFICULTIES.map(([name, value]) => `${name} ${value}`).join(' · ')}</p>

      <h3>Base por etapa</h3>
      <Load from={getLifeStages}>
        {(stages) => (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Etapa</th>
                  <th>Aguante</th>
                  <th>Umbral</th>
                  <th>Heridas</th>
                </tr>
              </thead>
              <tbody>
                {stages.map((s) => (
                  <tr key={s.name}>
                    <th>{s.name}</th>
                    <td>{s.stamina}</td>
                    <td>{s.wound_threshold}</td>
                    <td>{s.wounds}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Load>

      <h3>Maniobras</h3>
      <Load from={getTalents}>
        {(talents) => <TalentList talents={talents.filter((t) => t.group_name === 'Combate')} />}
      </Load>
    </>
  )
}
