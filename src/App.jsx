import { useState } from 'preact/hooks'
import DiscordPresence from './components/DiscordPresence.jsx'
import LinksSection from './components/LinksSection.jsx'

export default function App() {
  const [activeTab, setActiveTab] = useState('about')

  return (
    <>
      <div id="background-layer" />
      <div id="background-overlay" />

      <div id="main-container">
        <img
          src="/assets/image/natsume.webp"
          alt="Avatar"
          className="avatar"
          width="80"
          height="80"
          decoding="async"
        />

        <h1>ter3q</h1>
        <div className="subtitle">High School Student</div>

        <nav>
          <a
            className={activeTab === 'about' ? 'active' : undefined}
            onClick={() => setActiveTab('about')}
          >
            About
          </a>
          <a
            className={activeTab === 'links' ? 'active' : undefined}
            onClick={() => setActiveTab('links')}
          >
            Links
          </a>
        </nav>

        <main>
          <section
            id="about"
            className={activeTab === 'about' ? 'section-content active' : 'section-content'}
          >
            <p style={{ marginBottom: '25px', lineHeight: 1.8 }}>
              ゲームが好きな高校生です。
            </p>
            <DiscordPresence />
          </section>

          <section
            id="links"
            className={activeTab === 'links' ? 'section-content active' : 'section-content'}
          >
            <LinksSection />
          </section>
        </main>
      </div>
    </>
  )
}
