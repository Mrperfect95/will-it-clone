/* Filename-only heuristics. Use the same engine in the browser and Node. */
const CloneCheck = (() => {
  const systems = ['Windows', 'macOS', 'Linux'];

  function parseRepo(value) {
    const slug = value.trim().replace(/^(?:https:\/\/)?github\.com\//i, '')
      .replace(/\/$/, '').replace(/\.git$/i, '');
    if (!/^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?\/[a-z0-9._-]{1,100}$/i.test(slug)
        || /^\.+$/.test(slug.split('/')[1])) {
      throw new Error('Enter owner/repository or a full https://github.com/owner/repository URL.');
    }
    return slug;
  }

  function visible(path) {
    return JSON.stringify(path).slice(1,-1).replace(/[\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,
      ch => '\\u' + ch.charCodeAt(0).toString(16).padStart(4,'0')).replace(/ +$/, end => '␠'.repeat(end.length));
  }

  function analyze(entries) {
    const issues = [], win = ['Windows'], mac = ['macOS'];
    const windows = new Map(), apple = new Map(), nodes = new Set();
    let files = 0;
    function issue(os, title, paths, fix, level = 'error') {
      issues.push({ os, title, paths: paths.map(visible), fix, level });
    }
    function record(index, key, path) {
      if (!index.has(key)) index.set(key, path);
      const previous = index.get(key);
      return previous !== path ? previous : null;
    }
    for (const entry of entries) {
      if (!entry || typeof entry.path !== 'string' || !entry.path ||
          !['blob','tree','commit'].includes(entry.type)) {
        throw new Error('Unexpected tree entry. The scan stopped without a verdict.');
      }
      if (entry.type !== 'tree') files++;
      const pieces = entry.path.split('/');
      let path = '';
      for (const part of pieces) {
        path = path ? path + '/' + part : part;
        if (nodes.has(path)) continue;
        nodes.add(path);
        if (/^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³]) *(\.|$)/i.test(part)) {
          issue(win, 'Reserved device name', [path], 'Rename this component, for example by adding a prefix. Changing only its extension leaves the conflict in place.');
        }
        if (/[<>:"\\|?*\x00-\x1f]/.test(part)) {
          issue(win, 'Unsupported character', [path], 'Replace control characters and Windows punctuation such as : or * with a dash.');
        }
        if (/[ .]$/.test(part)) {
          issue(win, 'Trailing dot or space', [path], 'Remove trailing dots and spaces from the name.');
        }
        if (part.length > 255) issue(win,'Long filename',[path],'Shorten this individual name to 255 UTF-16 units or less.','warning');
        if (encodeURIComponent(part).replace(/%../g, '_').length > 255) {
          issue(['Linux'],'Long filename',[path],'This name exceeds 255 UTF-8 bytes. Shorten it for common Linux filesystems.','warning');
        }
        const previous = record(windows, path.toLowerCase(), path);
        const normalized = record(apple, path.normalize('NFD').toLowerCase().normalize('NFD'), path);
        const fix = 'Choose distinct names and update references. Use an intermediate name for case-only renames.';
        if (previous) issue(previous === normalized ? ['Windows','macOS'] : win, 'Case collision', [previous,path], fix);
        if (normalized && normalized !== previous) issue(mac, 'Unicode name collision', [normalized,path], fix);
      }
      if (entry.type !== 'tree' && entry.path.length >= 240) {
        issue(win,'Long checkout path',[entry.path],'Try a shorter checkout folder or shorten nested names. The limit depends on the machine.','warning');
      }
      if (entry.mode === '120000') issue(win,'Symbolic link',[entry.path],'Check that the local Git client and filesystem support symlinks.','warning');
    }
    issues.sort((a,b) => Number(a.level === 'warning') - Number(b.level === 'warning'));
    return {files, issues};
  }

  async function scan(input, request = fetch, signal) {
    const slug = parseRepo(input);
    const base = 'https://api.github.com/repos/' + slug;
    async function get(url) {
      const response = await request(url, {signal, credentials:'omit', referrerPolicy:'no-referrer'});
      if (response.status === 404) throw new Error('Repository or branch unavailable. Check the spelling and make sure it is public.');
      if (response.status === 409) throw new Error('This repository has no commits to scan yet.');
      if ([403,429].includes(response.status)) throw new Error('GitHub restricted this request. The anonymous API quota may be exhausted. Try again later.');
      if (!response.ok) throw new Error('GitHub returned HTTP ' + response.status + '. Try again later.');
      return response.json();
    }
    const meta = await get(base);
    if (!meta.default_branch) throw new Error('No default branch was returned.');
    const data = await get(base + '/git/trees/' + encodeURIComponent(meta.default_branch) + '?recursive=1');
    if (!Array.isArray(data.tree) || typeof data.truncated !== 'boolean') throw new Error('GitHub returned an incomplete response.');
    return {slug, branch: meta.default_branch, partial: data.truncated, sha:data.sha, ...analyze(data.tree)};
  }

  function summary(report, os) {
    const found = report.issues.filter(i => i.os.includes(os));
    const count = found.length;
    if (found.some(i=>i.level === 'error')) return ['error', count + (count === 1 ? ' issue' : ' issues')];
    if (count) return ['warning', count + (count === 1 ? ' warning' : ' warnings')];
    return report.partial ? ['unknown','Incomplete'] : ['pass','No issues found'];
  }

  function reportText(r) {
    return [r.demo ? 'Sample report' : 'GitHub filename report', r.slug, 'Branch ' + visible(r.branch),
      r.sha ? 'Tree ' + r.sha : '', (r.partial ? 'INCOMPLETE · ' : '') + r.files + (r.files === 1 ? ' entry checked' : ' entries checked'),
      ...systems.map(os => os + ' — ' + summary(r,os)[1]),
      ...r.issues.map(i => '\n[' + i.level + '] ' + i.os.join(', ') + ' — ' + i.title + '\n' + i.paths.join('\n') + '\n' + i.fix),
      '\nFilename checks only. Local settings and filesystem behavior may vary.'].filter(Boolean).join('\n');
  }
  return { systems, parseRepo, visible, analyze, scan, summary, reportText };
})();
if (typeof module !== 'undefined') module.exports = CloneCheck;
