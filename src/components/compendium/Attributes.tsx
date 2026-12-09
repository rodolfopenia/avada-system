import { getAttributes } from '../../lib/catalog'
import { Entry, Load } from './shared'

export default function Attributes() {
  return (
    <Load from={getAttributes}>
      {(attributes) =>
        attributes.map((attribute) => (
          <section key={attribute.name}>
            <h3>{attribute.name}</h3>
            {[...attribute.skills]
              .sort((a, b) => a.sort_order - b.sort_order)
              .map((skill) => (
                <Entry key={skill.name} title={skill.name}>
                  <p>
                    <strong>Proeza.</strong> {skill.feat_description}
                  </p>
                </Entry>
              ))}
          </section>
        ))
      }
    </Load>
  )
}
