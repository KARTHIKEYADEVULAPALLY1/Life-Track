import { useEffect, useState } from 'react';

import styles from './Skeleton.module.css';

const DELAY_MS = 200;

// Grey blocks the shape of the real cards while a list loads (DESIGN.md section 8).
// Nothing shows for the first 200 ms, so a fast load does not flash.
// label: what is loading, read out to screen readers. count: how many blocks.
export default function Skeleton({ label, count = 3 }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div role="status" aria-label={label} className={styles.list}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className={styles.block} aria-hidden="true" />
      ))}
    </div>
  );
}
