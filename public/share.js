const button = document.getElementById('copy');
const field = document.getElementById('link');
const label = button.querySelector('span');
const url = document.querySelector('link[rel="canonical"]').href;
let reset;
button.hidden = false;
button.addEventListener('click', async () => {
  clearTimeout(reset);
  try {
    await navigator.clipboard.writeText(url);
    field.hidden = true;
    label.textContent = '已复制';
  } catch {
    field.value = url;
    field.hidden = false;
    field.focus();
    field.select();
    label.textContent = '请手动复制';
  }
  reset = setTimeout(() => { label.textContent = '复制链接'; }, 2500);
});
