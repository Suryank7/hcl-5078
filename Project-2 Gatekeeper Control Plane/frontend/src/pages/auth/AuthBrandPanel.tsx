function NetworkIllustration() {
  return (
    <div className="sign-in-illustration" aria-hidden="true">
      <svg viewBox="0 0 640 360" fill="none" xmlns="http://www.w3.org/2000/svg">
        <g stroke="#8179FF" strokeWidth="1.5" opacity="0.42">
          <line x1="74" y1="312" x2="292" y2="42" />
          <line x1="356" y1="22" x2="526" y2="322" />
          <line x1="268" y1="16" x2="444" y2="330" />
          <line x1="118" y1="74" x2="572" y2="302" />
        </g>
        <g stroke="#8079F0" strokeWidth="1.5" opacity="0.5">
          <circle cx="144" cy="128" r="34" />
          <circle cx="272" cy="84" r="34" />
          <circle cx="398" cy="174" r="34" />
          <circle cx="512" cy="122" r="34" />
          <circle cx="566" cy="246" r="34" />
          <circle cx="142" cy="248" r="34" />
          <circle cx="286" cy="264" r="34" />
        </g>
        <g stroke="#5B547F" strokeWidth="1.5" opacity="0.6">
          <line x1="144" y1="128" x2="240" y2="128" />
          <line x1="272" y1="84" x2="368" y2="84" />
          <line x1="512" y1="122" x2="602" y2="122" />
        </g>
        <g stroke="#8F88FF" strokeWidth="1.8" opacity="0.8">
          <line x1="96" y1="284" x2="236" y2="226" />
          <line x1="236" y1="226" x2="444" y2="190" />
          <line x1="150" y1="330" x2="444" y2="190" />
          <line x1="150" y1="330" x2="356" y2="296" />
          <line x1="356" y1="296" x2="586" y2="332" />
          <line x1="444" y1="190" x2="586" y2="332" />
        </g>
        <g fill="#A9A3FF" stroke="#242B52" strokeWidth="3">
          <circle cx="96" cy="284" r="10" />
          <circle cx="236" cy="226" r="10" />
          <circle cx="444" cy="190" r="10" />
          <circle cx="150" cy="330" r="10" />
          <circle cx="356" cy="296" r="10" />
          <circle cx="586" cy="332" r="10" />
        </g>
      </svg>
    </div>
  )
}

interface AuthBrandPanelProps {
  chip?: string
  headline?: string
  copy?: string
  footer?: string
}

export function AuthBrandPanel({
  chip = 'Control plane',
  headline = 'One place to manage your API edge.',
  copy = 'A focused workspace for gateway operations, route configuration and platform analytics.',
  footer = 'Role-aware access · Backend-authenticated session',
}: AuthBrandPanelProps) {
  return (
    <section className="sign-in-brand" aria-label="Gatekeeper overview">
      <div className="sign-in-brand__header">
        <span className="brand-mark brand-mark--signin" aria-hidden="true">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M5 20V8.5A3.5 3.5 0 0 1 8.5 5h7A3.5 3.5 0 0 1 19 8.5V20" />
            <path d="M9 20v-8.5A2.5 2.5 0 0 1 11.5 9h1A2.5 2.5 0 0 1 15 11.5V20" />
            <path d="M5 20h4M15 20h4" />
          </svg>
        </span>
        <div>
          <div className="sign-in-brand__name">Gatekeeper</div>
          <div className="sign-in-brand__tagline">API GOVERNANCE CONSOLE</div>
        </div>
      </div>

      <div className="sign-in-brand__main">
        <span className="sign-in-brand__chip">{chip}</span>
        <h2 className="sign-in-brand__headline">{headline}</h2>
        <p className="sign-in-brand__copy">{copy}</p>
        <NetworkIllustration />
      </div>

      <div className="sign-in-brand__footer">{footer}</div>
    </section>
  )
}
