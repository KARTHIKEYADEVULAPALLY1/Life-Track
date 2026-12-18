import { Link } from 'react-router-dom';

import buttonStyles from './Button.module.css';
import styles from './LinkButton.module.css';

// A link that looks like a Button. Use "to" to go to another page of the app,
// or "href" (with "download") for a file.
export default function LinkButton({ to, href, variant = 'secondary', children, ...linkProps }) {
  const className = `${buttonStyles.button} ${buttonStyles[variant]} ${styles.link}`;

  if (to) {
    return (
      <Link to={to} className={className} {...linkProps}>
        {children}
      </Link>
    );
  }
  return (
    <a href={href} className={className} {...linkProps}>
      {children}
    </a>
  );
}
