<div align="center">

# ✨ Avada System ✨

**El compañero mágico del foro de rol [Harry Potter Avada Kedavra](https://hp-avada-kedavra.foroactivo.com/)**

*Construido por y para la comunidad de Avada.*

![React](https://img.shields.io/badge/React-19-d4af5a?logo=react&logoColor=white&labelColor=0e1a16)
![TypeScript](https://img.shields.io/badge/TypeScript-7-2a4f9c?logo=typescript&logoColor=white&labelColor=0e1a16)
![Supabase](https://img.shields.io/badge/Supabase-Free-1f7a4d?logo=supabase&logoColor=white&labelColor=0e1a16)
![Cloudflare Pages](https://img.shields.io/badge/Cloudflare-Pages-a3262a?logo=cloudflare&logoColor=white&labelColor=0e1a16)

<img src="docs/img/login.png" alt="Pantalla de entrada de Avada System" width="720">

</div>

---

## 🏰 ¿Qué es Avada Kedavra?

[**Harry Potter Avada Kedavra**](https://hp-avada-kedavra.foroactivo.com/) es un foro de **rol escrito en español** ambientado en el mundo de Harry Potter, con vida desde 2003. Allí creas tu personaje, escribes su historia y la compartes con otros jugadores: Hogwarts, Gringotts, El Profeta, el Quidditch y mucho más te esperan en el año 2033.

### 🦉 ¡Estás invitado!

No hace falta experiencia previa en rol: solo ganas de escribir e imaginar.

### 👉 [**Regístrate en el foro y recibe tu carta**](https://hp-avada-kedavra.foroactivo.com/)

## 🔮 ¿Para qué sirve este sistema?

El foro es donde se cuentan las historias. Avada System nace para ayudar con las **fichas de personaje** y las **tiradas** del sistema de juego, inspirado en los juegos de rol de mesa y basado en un dado de diez caras (**1d10**).

| Estado | Función |
|:---:|---|
| 🧪 | Inicio de sesión con usuario y contraseña *(en pruebas)* |
| 📜 | Fichas de personaje: atributos, habilidades e historia |
| 🎲 | Tiradas de 1d10 |
| ⚔️ | Combate |

🧪 en pruebas · el resto está por construir.

> **Nota:** registrarse en el **foro** está abierto a cualquiera. Las cuentas de **Avada System** las crea la administración.

## 🧰 Tecnología

Pensado para ser ligero y funcionar con planes gratuitos.

- **Frontend:** React, Vite y TypeScript
- **Base de datos y acceso:** Supabase, con seguridad por filas (RLS)
- **Alojamiento:** Cloudflare Pages
- **Keepalive:** un Cloudflare Worker evita que Supabase se pause por inactividad

## 🚀 Ejecutarlo en tu computadora

Necesitas [Node.js](https://nodejs.org/) 22 o superior y un proyecto de Supabase propio.

```bash
npm install
cp .env.example .env.local   # completa tu URL y clave publishable
npm run dev
```

La preparación de la base de datos y la publicación se explican paso a paso en la [guía de configuración](docs/configuracion.md).

```text
src/                  Aplicación web
supabase/migrations/  Base de datos
workers/keepalive/    Tarea que mantiene activo Supabase
docs/                 Guías y reglas del sistema
```

## 🤝 Colaborar

Toda ayuda de la comunidad es bienvenida: ideas, errores encontrados, reglas por aclarar o código. Abre un *issue* en este repositorio o coméntalo en el foro.

Si vas a aportar código:

- Código y base de datos en **inglés**; textos de la web y documentación en **español**.
- **Nunca** subas claves secretas, contraseñas ni datos de jugadores.
- No añadas imágenes, logos ni tipografías oficiales de Harry Potter.

---

<div align="center">

**Travesura realizada** 🪄

<sub>Proyecto de fans, sin ánimo de lucro y sin afiliación con J.K. Rowling ni Warner Bros.<br>Harry Potter y sus elementos pertenecen a sus respectivos propietarios.</sub>

</div>
