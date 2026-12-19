(() => {
  'use strict';
  const { systems, scan, analyze, visible, summary, reportText } = CloneCheck;
  const $ = id => document.getElementById(id);
  const platformIcons = [
    '<path d="M1 4 10 2.7V11H1zm10.5-1.5L23 1v10H11.5zM1 12.5h9V21l-9-1.3zm10.5 0H23V23l-11.5-1.7z"/>',
    '<path d="M16.8 1c.1 2.8-2.1 5.2-4.9 5.2C11.8 3.6 14.1 1.2 16.8 1ZM21 8.6c-4 2.5-3.2 7.5.6 9.1-1.2 2.7-2.8 5.3-5 5.3-1.3 0-2.4-1-4.1-1-1.9 0-2.9 1-4.2 1C5 23 2 16.6 2 12.6 2 8 5 6.1 7.9 6.1c1.8 0 3.3 1.1 4.5 1.1 1.2 0 2.9-1.2 4.8-1.2 1.4 0 2.9.7 3.8 2.6Z"/>',
    '<rect x="1" y="3" width="22" height="18" rx="4"/><path stroke="white" stroke-width="1.7" fill="none" d="m5 8 4 4-4 4m6 0h7"/>'
  ];
  let report, filter, limit, active;
  function make(tag, text, name) {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (name) el.className = name;
    return el;
  }

  function render() {
    $('report').hidden = false;
    $('name').textContent = report.slug;
    $('tag').hidden = !report.demo;
    $('partial').hidden = !report.partial;
    $('meta').textContent = visible(report.branch) + ' · ' + report.files.toLocaleString() + (report.files === 1 ? ' entry checked' : ' entries checked');
    $('platforms').replaceChildren(...systems.map((os,index) => {
      const [level, message] = summary(report, os);
      const button = make('button', undefined, 'platform');
      // Only bundled icon constants go through the HTML parser.
      button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">' + platformIcons[index] + '</svg>';
      const label = make('span',os);
      label.append(make('small', message, level));
      button.append(label);
      button.setAttribute('aria-pressed', String(filter === os));
      button.onclick = () => {
        filter = filter === os ? '' : os;
        limit = 30;
        render();
        $('platforms').children[index].focus();
      };
      return button;
    }));
    $('reset').hidden = !filter;
    findings();
  }

  function findings() {
    const items = report.issues.filter(i => !filter || i.os.includes(filter));
    $('count').textContent = (filter || 'All') + ' findings (' + items.length + ')';
    const rows = items.slice(0,limit).map(issue => {
      const row = make('details'), head = make('summary');
      const label = make('span', issue.title, 'summaryText');
      for (const path of issue.paths) label.append(make('code', path));
      head.append(make('span', issue.level, 'badge ' + issue.level), label, make('span', issue.os.join(' · '), 'affected'));
      row.append(head, make('p',issue.fix));
      return row;
    });
    if (!rows.length) rows.push(make('p', report.partial ? 'No conflicts in the paths returned. The scan is incomplete.' : 'No filename issues detected by these checks.'));
    $('issues').replaceChildren(...rows);
    $('more').hidden = limit >= items.length;
  }

  function show(result) {
    report = result;
    filter = '';
    limit = 30;
    $('status').textContent = '';
    render();
  }
  function sample() {
    active?.abort();
    active = null;
    $('submit').disabled = false;
    $('input').value = '';
    const paths = ['README.md','LICENSE','package.json','src/index.js','src/aux/logger.js','src/Badge.js','src/badge.js','tests/index.js','assets/icon.svg','docs/guide.md','tools/build'];
    const tree = paths.map(path => ({path, type:'blob', mode:path === 'tools/build' ? '120000' : '100644'}));
    show({demo:true,slug:'example/starter-kit',branch:'main',...analyze(tree)});
  }
  $('form').onsubmit = async event => {
    event.preventDefault();
    active?.abort();
    const task = active = new AbortController();
    const timer = setTimeout(() => task.abort(), 30000);
    $('report').hidden = true;
    $('submit').disabled = true;
    $('status').textContent = 'Reading the repository tree…';
    try {
      const result = await scan($('input').value, fetch, task.signal);
      if (task === active) {
        show(result);
        $('status').textContent = (result.partial ? 'Partial scan' : 'Scan complete') + ' · ' + result.issues.length + ' findings';
      }
    } catch (error) {
      if (task !== active) return;
      $('status').textContent = task.signal.aborted ? 'The scan timed out. Try again.' :
        error instanceof TypeError ? 'Cannot reach GitHub. Check your connection or try the standalone app.' : error.message;
    } finally {
      clearTimeout(timer);
      if (active === task) {
        $('submit').disabled = false;
        active = null;
      }
    }
  };
  $('more').onclick = () => { limit += 30; findings(); };
  $('reset').onclick = () => { filter = ''; limit = 30; render(); $('platforms').firstChild.focus(); };
  $('sample').onclick = sample;
  $('help').onclick = () => $('info').showModal();
  $('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(reportText(report));
      $('status').textContent = 'Report copied.';
    } catch {
      $('status').textContent = 'Clipboard unavailable. Use the download button to save the report.';
    }
  };
  $('save').onclick = () => {
    const url = URL.createObjectURL(new Blob([reportText(report)],{type:'text/plain;charset=utf-8'}));
    const link = make('a');
    link.href = url;
    link.download = report.slug.replace('/', '-') + '-checkout.txt';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  };
  const user = /^([a-z0-9-]+)\.github\.io$/i.exec(location.hostname);
  const repo = location.pathname.split('/')[1];
  if (user && /^[a-z0-9._-]+$/i.test(repo)) {
    $('repo').href = 'https://github.com/' + user[1] + '/' + repo;
    $('repo').hidden = false;
  }
  sample();
})();
