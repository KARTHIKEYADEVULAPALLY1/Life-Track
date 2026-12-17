import { useEffect, useState } from 'react';

import { apiRequest } from '../../api/client.js';
import PagePlaceholder from '../../components/PagePlaceholder/PagePlaceholder.jsx';
import styles from './TodayPage.module.css';

const statusText = {
  checking: 'Checking…',
  connected: 'Connected',
  unreachable: 'Not reachable. Is the server running?',
};

export default function TodayPage() {
  const [apiStatus, setApiStatus] = useState('checking');

  // Temporary: proves the browser, the Vite proxy and the server are connected.
  // It is replaced by the real Today data once the dashboard endpoint exists.
  useEffect(() => {
    // If the page is left before the answer arrives, the answer is ignored.
    let isCurrent = true;

    apiRequest('/health')
      .then(() => {
        if (isCurrent) setApiStatus('connected');
      })
      .catch(() => {
        if (isCurrent) setApiStatus('unreachable');
      });

    return () => {
      isCurrent = false;
    };
  }, []);

  return (
    <PagePlaceholder title="Today">
      <p className={styles.apiStatus} role="status">
        API status: {statusText[apiStatus]}
      </p>
    </PagePlaceholder>
  );
}
