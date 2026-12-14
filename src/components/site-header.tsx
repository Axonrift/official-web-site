"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
} from "react";
import { BrandWordmark } from "@/components/brand-wordmark";
import { Icon } from "@/components/icon";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  contactEmail,
  contactLocation,
  contactPhone,
  navigation,
  socialLinks,
} from "@/content/home";

const mobileNavLinks = [
  ...navigation,
  { href: "#faq", label: "FAQ" },
] as const;

const trackedSectionHrefs = [
  ...mobileNavLinks.map(({ href }) => href),
  "#contact",
] as const;

function detectActiveSection() {
  if (typeof window === "undefined") return "";
  const anchorLine = Math.min(window.innerHeight * 0.38, 320);
  let current = "";
  for (const href of trackedSectionHrefs) {
    const element = document.getElementById(href.slice(1));
    if (!element) continue;
    const rect = element.getBoundingClientRect();
    if (rect.top <= anchorLine) {
      current = href;
    }
  }
  return current;
}

let supportsDisplayTransition: boolean | undefined;

function canTransitionDisplay() {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (
    typeof window === "undefined" ||
    !window.CSS?.supports?.("transition-behavior", "allow-discrete") ||
    !document.body
  ) {
    return false;
  }
  const probe = document.createElement("div");
  probe.style.cssText =
    "transition: display 1s allow-discrete !important; display: block;";
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = "none";
  supportsDisplayTransition = getComputedStyle(probe).display === "block";
  probe.remove();
  return supportsDisplayTransition;
}

function supportsTopLayerExit() {
  return (
    typeof window !== "undefined" &&
    Boolean(window.CSS?.supports?.("overlay", "auto")) &&
    canTransitionDisplay()
  );
}

export function SiteHeader() {
  const menuDialog = useRef<HTMLDialogElement>(null);
  const clickLockUntil = useRef(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState("");
  const [compact, setCompact] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [keyboardFocus, setKeyboardFocus] = useState(false);
  const expanded = !compact || hovered || keyboardFocus;

  useEffect(() => {
    let frame = 0;
    function update() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        setCompact(window.scrollY > 120);
        if (performance.now() >= clickLockUntil.current) {
          setActiveSection(detectActiveSection());
        }
      });
    }
    function syncFromHash() {
      const hash = window.location.hash;
      if ((trackedSectionHrefs as readonly string[]).includes(hash)) {
        setActiveSection(hash);
      } else if (hash === "#top" || hash === "") {
        setActiveSection(detectActiveSection());
      }
    }
    update();
    syncFromHash();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("hashchange", syncFromHash);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update);
      window.removeEventListener("hashchange", syncFromHash);
    };
  }, []);

  const closeMenu = useCallback(async () => {
    const dialog = menuDialog.current;
    if (!dialog || !dialog.open) return;

    if (!supportsTopLayerExit()) {
      dialog.setAttribute("data-closing", "");
      const animations = dialog.getAnimations({ subtree: true });
      if (animations.length > 0) {
        await Promise.race([
          Promise.allSettled(animations.map((animation) => animation.finished)),
          new Promise<void>((resolve) => setTimeout(resolve, 450)),
        ]);
      }
      if (!dialog.hasAttribute("data-closing")) return;
      dialog.removeAttribute("data-closing");
    }

    if (dialog.open) dialog.close();
  }, []);

  const openMenu = useCallback(() => {
    const dialog = menuDialog.current;
    if (!dialog || dialog.open) return;
    if (performance.now() >= clickLockUntil.current) {
      setActiveSection(detectActiveSection());
    }
    dialog.removeAttribute("data-closing");
    dialog.showModal();
    setMenuOpen(true);
  }, []);

  useEffect(() => {
    const dialog = menuDialog.current;
    if (!dialog) return;

    const handleCancel = (event: Event) => {
      if (event.cancelable) {
        event.preventDefault();
        void closeMenu();
      }
    };

    const handleClose = () => {
      dialog.removeAttribute("data-closing");
      setMenuOpen(false);
    };

    dialog.addEventListener("cancel", handleCancel);
    dialog.addEventListener("close", handleClose);

    const desktopQuery = window.matchMedia("(min-width: 941px)");
    const handleDesktopMatch = (event: MediaQueryListEvent) => {
      if (event.matches && dialog.open) {
        dialog.removeAttribute("data-closing");
        dialog.close();
      }
    };
    desktopQuery.addEventListener("change", handleDesktopMatch);

    return () => {
      dialog.removeEventListener("cancel", handleCancel);
      dialog.removeEventListener("close", handleClose);
      desktopQuery.removeEventListener("change", handleDesktopMatch);
    };
  }, [closeMenu]);

  async function handleSectionLink(
    event: MouseEvent<HTMLAnchorElement>,
    href: string,
  ) {
    event.preventDefault();
    clickLockUntil.current = performance.now() + 900;
    setActiveSection(href === "#top" ? "" : href);
    await closeMenu();

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const behavior: ScrollBehavior = reduceMotion ? "auto" : "smooth";

    if (href === "#top") {
      window.history.pushState(null, "", "#top");
      window.scrollTo({ top: 0, behavior });
      return;
    }

    const id = href.slice(1);
    const target = document.getElementById(id);
    if (window.location.hash !== href) {
      window.history.pushState(null, "", href);
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    }
    target?.scrollIntoView({ behavior, block: "start" });
  }

  return (
    <>
      <header
        className="site-header"
        data-compact={compact}
        data-expanded={expanded}
      >
        <div
          className="header-bar wrap"
          onPointerEnter={(event) => {
            if (event.pointerType !== "touch") setHovered(true);
          }}
          onPointerLeave={() => setHovered(false)}
          onFocusCapture={(event) => {
            if (event.target.matches(":focus-visible")) setKeyboardFocus(true);
          }}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget))
              setKeyboardFocus(false);
          }}
        >
          <a className="brand" href="#top" aria-label="Axonrift home">
            <BrandWordmark />
          </a>
          <nav
            className="desktop-nav"
            aria-label="Main"
            inert={!expanded}
            aria-hidden={!expanded}
          >
            {navigation.map(({ href, label }) => (
              <a key={href} href={href}>
                {label}
              </a>
            ))}
          </nav>
          <div className="header-actions">
            <ThemeToggle />
            <a className="button header-cta" href="#contact">
              Start a project <Icon name="up-right" />
            </a>
            <button
              type="button"
              className="mobile-menu-trigger"
              aria-expanded={menuOpen}
              aria-controls="mobile-nav-dialog"
              onClick={openMenu}
            >
              <span className="menu-text">Menu</span>
              <span className="menu-symbol" aria-hidden="true">
                <i />
                <i />
              </span>
            </button>
          </div>
        </div>
      </header>

      <dialog
        ref={menuDialog}
        id="mobile-nav-dialog"
        className="mobile-menu-dialog"
        aria-label="Site navigation"
      >
        <div className="mobile-menu-surface">
          <div className="mobile-menu-art" aria-hidden="true">
            <svg viewBox="0 0 1452 1361" focusable="false">
              <path
                vectorEffect="non-scaling-stroke"
                d="M 65.4 55.4 Q 26.0 0.0 94.0 0.0 L 379.0 0.0 Q 447.0 0.0 483.8 57.2 L 818.2 577.8 Q 855.0 635.0 787.0 635.0 L 546.0 635.0 Q 478.0 635.0 438.6 579.6 Z"
              />
              <path
                vectorEffect="non-scaling-stroke"
                d="M 974.3 56.6 Q 1012.0 0.0 1080.0 0.0 L 1356.0 0.0 Q 1424.0 0.0 1384.8 55.6 L 1016.2 578.4 Q 977.0 634.0 940.6 576.6 L 824.4 393.4 Q 788.0 336.0 825.7 279.4 Z"
              />
              <path
                vectorEffect="non-scaling-stroke"
                d="M 424.2 794.4 Q 465.0 740.0 533.0 740.0 L 787.0 740.0 Q 855.0 740.0 816.0 795.7 L 460.0 1304.3 Q 421.0 1360.0 353.0 1360.0 L 68.0 1360.0 Q 0.0 1360.0 40.8 1305.6 Z"
              />
              <path
                vectorEffect="non-scaling-stroke"
                d="M 943.1 795.8 Q 982.0 740.0 1023.0 794.3 L 1409.0 1305.7 Q 1450.0 1360.0 1382.0 1360.0 L 1090.0 1360.0 Q 1022.0 1360.0 983.8 1303.8 L 827.2 1073.2 Q 789.0 1017.0 827.9 961.2 Z"
              />
            </svg>
          </div>
          <div className="mobile-menu-shell wrap">
            <div className="mobile-menu-bar">
              <p></p>
              <button
                type="button"
                className="mobile-menu-close"
                aria-label="Close navigation menu"
                autoFocus
                onClick={() => void closeMenu()}
              >
                <span className="menu-close-symbol" aria-hidden="true">
                  <i />
                  <i />
                </span>
              </button>
            </div>

            <nav className="mobile-menu-nav" aria-label="Mobile">
              <ol className="mobile-menu-list">
                {mobileNavLinks.map(({ href, label }, index) => (
                  <li
                    key={href}
                    className="mobile-menu-item"
                    style={{ "--item-index": index } as CSSProperties}
                  >
                    <a
                      href={href}
                      aria-current={
                        activeSection === href ? "location" : undefined
                      }
                      onClick={(event) => void handleSectionLink(event, href)}
                    >
                      <span className="mobile-menu-index" aria-hidden="true">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="mobile-menu-label">{label}</span>
                      <span className="mobile-menu-arrow" aria-hidden="true">
                        <Icon name="up-right" />
                      </span>
                    </a>
                  </li>
                ))}
              </ol>
            </nav>

            <div className="mobile-menu-footer">
              <a
                className="button button-arrow mobile-menu-cta"
                href="#contact"
                onClick={(event) => void handleSectionLink(event, "#contact")}
              >
                Start a project{" "}
                <span>
                  <Icon name="arrow" />
                </span>
              </a>

              <div className="mobile-menu-meta">
                <address className="mobile-menu-contact">
                  <a
                    className="mobile-menu-email"
                    href={`mailto:${contactEmail}`}
                  >
                    {contactEmail}
                  </a>
                  <p className="mobile-menu-line">
                    <a href={`tel:${contactPhone.tel}`}>
                      {contactPhone.display}
                    </a>
                    <span aria-hidden="true">·</span>
                    <a
                      href={contactPhone.whatsapp}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      WhatsApp
                    </a>
                  </p>
                  <p className="mobile-menu-location">
                    {contactLocation.locality}, {contactLocation.country}
                  </p>
                </address>

                <div className="mobile-menu-socials" aria-label="Social media">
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
                </div>
              </div>
            </div>
          </div>
        </div>
      </dialog>
    </>
  );
}
