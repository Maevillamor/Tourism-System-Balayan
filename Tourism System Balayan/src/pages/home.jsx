
import '../style.css';
import SurveyQRCard from '../Survey/SurveyQRCard.jsx';

export function HomeNav({
  onBook,
  onTrack,
  onHome,
  onSurvey,
  onAbout,
  onContact,
  homePage = true,
  current = '',
}) {
  const sectionHref = (section) => `${homePage ? '' : '/'}#${section}`;
  const here = (name) => (current === name ? 'page' : undefined);

  // Sa ibang pahina (Survey, Track, Book), puwedeng i-click ang logo para bumalik sa Home.
  const brand = (
    <>
      <img src="/balayanlogo.png" alt="Visit Balayan" />
      <div>
        <strong>Visit Balayan</strong>
        <small>Tourism Office of Balayan</small>
      </div>
    </>
  );

  return (
    <header className="home-nav">
      {homePage ? (
        <div className="home-brand">{brand}</div>
      ) : (
        <a className="home-brand" href="/" onClick={onHome}>{brand}</a>
      )}

      <nav aria-label="Main navigation">
        <a href={sectionHref('home')} aria-current={here('home')} onClick={homePage ? undefined : onHome}>Home</a>
        <a href={sectionHref('survey')} aria-current={here('survey')} onClick={homePage ? undefined : onSurvey}>Survey</a>
        <a href={sectionHref('about')} onClick={homePage ? undefined : onAbout}>About</a>
        <a href={sectionHref('contact')} onClick={homePage ? undefined : onContact}>Contact</a>
        <button aria-current={here('track')} onClick={onTrack}>Track Appointment</button>
        <button className="nav-book" aria-current={here('book')} onClick={onBook}>
          Book Appointment
        </button>
      </nav>
    </header>
  );
}

export default function Home({ onBook, onTrack }) {
  return (
    <>
      <HomeNav onBook={onBook} onTrack={onTrack} />

      {/* HERO SECTION */}
      <section className="hero" id="home">
        <div className="hero-content">
          <span className="hero-tag">Official Tourism Office</span>
          <h1>Discover Balayan</h1>
          <p>
            Your official gateway to heritage sites, community
            tours, and local experiences in Balayan. Plan your
            visit, receive guidance, and connect with the
            tourism office for a smoother journey.
          </p>

          <div className="hero-buttons">
            <button
              onClick={() =>
                document.getElementById('survey')?.scrollIntoView({
                  behavior: 'smooth'
                })
              }
            >
              Scan QR Code for the Survey
            </button>
            <button className="light-btn" onClick={onBook}>
              Book an Appointment
            </button>
          </div>

          <div className="hero-tags">
            <span>Heritage sites</span>
            <span>Community tours</span>
            <span>Local experiences</span>
          </div>
        </div>

        <div className="hero-image">
          <img src="/BLYN.jpg" alt="Discover Balayan" />
        </div>
      </section>

      {/* ATTRACTIONS */}
      <section className="attractions" id="attractions">
        <span className="section-label">Featured attractions</span>
        <h2>Explore Balayan</h2>
        <p>
          A curated selection of places to visit, stories to
          discover, and local experiences to plan around.
        </p>

        <div className="attraction-grid">
          <article className="attraction-card">
            <h3>Historic Landmarks</h3>
            <img
              src="/Immaculate_Concepcion_Parish_Balayan_Batangas4.jpg"
              alt="Balayan Church"
            />
            <p>
              Discover historic architecture, cultural markers,
              and the stories that define Balayan.
            </p>
          </article>

          <article className="attraction-card">
            <h3>Baywalk</h3>
            <img src="/baywalk.jpg" alt="Balayan Baywalk" />
            <p>
              Enjoy the scenic coastal views and experience
              the relaxing atmosphere of Balayan.
            </p>
          </article>

          <article className="attraction-card">
            <h3>Parada ng Lechon</h3>
            <img src="/paradangletchon.jpg" alt="Parada ng Lechon" />
            <p>
              Experience one of Balayan's well-known cultural
              celebrations and local traditions.
            </p>
          </article>
        </div>
      </section>

      {/* SURVEY */}
      <section className="survey-section" id="survey">
        <div>
          <span className="section-label">Municipality of Balayan</span>
          <h2>Help us serve you better.</h2>
          <h3>Client Satisfaction Measurement (CSM)</h3>
          <p>
            Your feedback helps the Tourism Office improve
            its services and provide a better experience
            for every visitor.
          </p>
          <p>
            Personal information shared will be kept confidential.
          </p>
        </div>

        <SurveyQRCard />
      </section>

      {/* ABOUT SECTION */}
      <section className="about-section" id="about">

        <div className="about-content">
          <span className="section-label">Get to know us</span>
          <h2>Discover the Story of Balayan</h2>

          <p>
            Balayan is a historic municipality in Batangas
            known for its rich cultural heritage, beautiful
            landmarks, local traditions, and vibrant community.
            From its historical church to its famous Parada
            ng Lechon, Balayan offers visitors a meaningful
            glimpse of Filipino culture and hospitality.
          </p>

          <h3>About the Tourism Office</h3>

          <p>
            The Tourism Office of Balayan is dedicated to
            promoting the municipality's tourism destinations,
            preserving its cultural identity, and providing
            visitors with helpful information and assistance.
            Through this platform, visitors can conveniently
            explore attractions, access tourism services,
            and schedule appointments.
          </p>
        </div>

        {/* MISSION AND VISION */}
        <div className="about-mission">

          <div className="mission-card">
            <span className="about-icon">✦</span>
            <h3>Our Mission</h3>
            <p>
              To promote Balayan as a welcoming tourism
              destination while preserving its cultural
              heritage, supporting local communities,
              and delivering quality tourism services.
            </p>
          </div>

          <div className="vision-card">
            <span className="about-icon">✧</span>
            <h3>Our Vision</h3>
            <p>
              To establish Balayan as a recognized heritage
              and cultural destination where history,
              tradition, and community thrive together.
            </p>
          </div>

        </div>

      </section>

      {/* CONTACT */}
      <section className="contact-section" id="contact">
        <div>
          <span className="section-label">Contact us</span>
          <h2>Questions about your visit?</h2>
          <p>
            Reach the Tourism Office of Balayan for visitor
            information, local guidance, and help planning your trip.
          </p>
        </div>

        <div className="contact-grid">
          <div>
            <strong>Visit us</strong>
            <p>Municipal Hall, Poblacion, Balayan, Batangas 4213</p>
          </div>
          <div>
            <strong>Call us</strong>
            <p>(043)-779-8380</p>
          </div>
          <div>
            <strong>Email us</strong>
            <p>info@balayan.gov.ph</p>
          </div>
          <div>
            <strong>Office hours</strong>
            <p>Monday – Friday 8:00AM - 4:00PM</p>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="home-footer">
        <div>
          <strong>Visit Balayan</strong>
          <p>Tourism Office of Balayan</p>
          <p>
            Your gateway to discovering the beauty and heritage of Balayan.
          </p>
        </div>

        <div>
          <strong>Navigation</strong>
          <p><a href="#home">Home</a></p>
          <p><a href="#attractions">Attractions</a></p>
          <p><a href="#about">About</a></p>
          <p><a href="#contact">Contact</a></p>
        </div>

        <div>
          <strong>Services</strong>
          <p>Tourism information and Assistance</p>
          <p>Tour guide accredetation</p>
          <p>Tourism establishment accredetation</p>
          <p>Event or venue inquiry</p>
        </div>
      </footer>
    </>
  );
}