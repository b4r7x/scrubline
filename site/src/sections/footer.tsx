import { repository } from '../links';

export function Footer() {
  return (
    <footer>
      <p><a href={`${repository}/blob/main/LICENSE`}>MIT license</a>. Source on <a href={repository}>GitHub</a>. Decoding by <a href="https://mediabunny.dev">Mediabunny</a> (MPL-2.0). The player on this page is <a href="https://github.com/video-dev/hls.js">hls.js</a>.</p>
    </footer>
  );
}
