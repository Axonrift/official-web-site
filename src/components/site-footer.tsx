import { BrandWordmark } from "@/components/brand-wordmark";
import { Icon } from "@/components/icon";
import {
  contactLocation,
  contactPhone,
  navigation,
  services,
} from "@/content/home";

const socialLinks = [
  {
    label: "LinkedIn",
    icon: "linkedin",
    href: "https://www.linkedin.com/company/axonrift",
  },
  {
    label: "Facebook",
    icon: "facebook",
    href: "https://www.facebook.com/profile.php?id=61597005831223",
  },
  {
    label: "Instagram",
    icon: "instagram",
    href: "https://www.instagram.com/axonrift.dev?lqvp=cDUzYndpY2c5ZXRn",
  },
] as const;

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="footer-top">
          <div className="footer-invitation" data-reveal>
            <h2>
              Let's build
              <br />
              <span className="text-accent">what's next.</span>
            </h2>
            <a className="button button-arrow" href="#contact">
              Start a project{" "}
              <span>
                <Icon name="arrow" />
              </span>
            </a>
          </div>
          <div className="footer-links" data-reveal>
            <nav aria-label="Footer explore">
              <p className="micro-label">Explore</p>
              {navigation.map(({ href, label }) => (
                <a href={href} key={href}>
                  {label}
                </a>
              ))}
              <a href="#faq">FAQ</a>
              <a href="#contact">Contact</a>
            </nav>
            <nav aria-label="Footer services">
              <p className="micro-label">What we build</p>
              {services.map(({ id, title }) => (
                <a href="#contact" data-inquiry-topic={id} key={id}>
                  {title}
                </a>
              ))}
            </nav>
          </div>
        </div>
        <div className="footer-brand" data-reveal>
          <a className="footer-wordmark" href="#top" aria-label="Axonrift home">
            <BrandWordmark />
          </a>
          <div className="footer-brand-aside">
            <address className="footer-contact">
              <p>
                <Icon name="pin" />
                Based in {contactLocation.locality}, {contactLocation.country}
              </p>
              <p>
                <Icon name="phone" />
                <a href={`tel:${contactPhone.tel}`}>{contactPhone.display}</a>
                <span aria-hidden="true">·</span>
                <a
                  href={contactPhone.whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  WhatsApp
                </a>
              </p>
            </address>
            <nav className="footer-socials" aria-label="Social media">
              {socialLinks.map(({ label, icon, href }) => (
                <a
                  key={icon}
                  href={href}
                  aria-label={label}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Icon name={icon} />
                </a>
              ))}
            </nav>
          </div>
        </div>
        {/* No data-reveal: as the last element on the page its entrance offset
            extends the scroll height, so a restored scroll position can leave
            it stuck hidden. It stays visible and follows the panel above. */}
        <div className="footer-bottom">
          <p className="p">
            © <span>Axonrift</span> 2026. All rights reserved.
          </p>
          <a className="quiet-link" href="#top">
            Back to top <Icon name="up-right" />
          </a>
        </div>
      </div>
    </footer>
  );
}
