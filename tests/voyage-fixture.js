// Compiled worklog fixture. The settings page is rendered by the real patch.
document.querySelector('#root').innerHTML = `
  <aside class="tf-nav"><button>工時與日曆</button></aside>
  <section class="tf-board"><main class="hw-page">
    <header class="hw-heading"><h1>工時與日曆</h1></header>
    <button id="month">下個月</button>
    <section class="hw-month-tools">
      <div class="hw-monthline"><span>2026-11 共 1 筆</span><button>下載 ECP 月報</button></div>
      <button class="hw-sync">Google 日曆同步 · 查看</button><p>同步診斷中</p>
    </section>
    <button>儲存正式工時</button>
    <p role="status" class="hw-notice"></p>
    <div class="view-tabs"><button>月曆</button></div>
    <div class="toolbar-tools"><button>檢視</button></div>
  </main></section>`;

document.querySelector('#month').onclick = () => {
  document.querySelector('.hw-monthline span').firstChild.data = '2026-12 共 1 筆';
};
document.querySelector('.hw-monthline button').onclick = (event) => {
  const button = event.currentTarget;
  button.disabled = true;
  document.querySelector('.hw-notice').textContent = '';
  const download = document.createElement('a');
  download.href = URL.createObjectURL(new Blob(['date,task\n2026-12-06,\n']));
  download.download = 'ECP-2026-12.csv';
  download.click();
  setTimeout(() => {
    button.disabled = false;
    document.querySelector('.hw-notice').textContent = '已產生 1 筆原格式ECP月報。';
    URL.revokeObjectURL(download.href);
  }, 50);
};

window.mockWorklogDialog = (title) => {
  document.querySelector('dialog.hw-dialog')?.remove();
  document.querySelector('.hw-page').insertAdjacentHTML('beforeend', `
    <dialog class="hw-dialog" open>
      <header><h2>${title}</h2></header>
      <label>日期<input type="date" value="2026-12-06"></label>
      <label>開始時間<input type="time" value="23:30"></label>
      <label>時數<input type="number" value="2"></label>
      <label>假別／請假名稱<input type="text" value="特休"></label>
      <label>記錄類型<select><option>請假</option></select></label>
      <label>關聯原任務<select><option>任務 A</option></select></label>
      <button>儲存正式工時</button>
    </dialog>`);
};
