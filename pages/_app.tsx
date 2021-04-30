import "../css/index.css";

import Head from "next/head";

function App({ Component, pageProps }) {
  return (
    <div>
      <Head>
        <title>Auth Emoji</title>
        <meta
          name="Description"
          content="Two factor authentication using emojis!"
        />
        <link
          rel="icon"
          href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>🔑</text></svg>"
        />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      </Head>

      <Component {...pageProps} />
    </div>
  );
}

export default App;
