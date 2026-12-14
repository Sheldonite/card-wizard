// Wizard's Journal. Sections share the game's modal, focus and back navigation.
(function (root) {
  'use strict';
  const chapters = new Map();
  const register = (key, chapter) => {
    if (!/^[a-z-]+$/.test(key) || chapters.has(key) || !chapter.render) throw new Error('Invalid journal chapter ' + key);
    chapters.set(key, chapter);
  };
  function view(context) {
    const {data, button, esc, detail} = context;
    const chapter = chapters.get(detail);
    if (chapter) {
      const result = chapter.render(context);
      return {
        kicker: 'Wizard’s Journal',
        title: chapter.title,
        body: '<div class="journal-page" data-chapter="'+detail+'">'+result+'</div>',
        footer: button('journal','‹ Journal') + (chapter.footer?.(context) || '')
      };
    }
    const ordered = [...chapters].sort((a,b)=>(a[1].order || 0)-(b[1].order || 0));
    const links = ordered.map(([key,c])=>{
      const summary = typeof c.summary === 'function' ? c.summary(data) : c.summary;
      return '<button type="button" class="journal-leaf" data-cw="journal" data-value="'+key+'">'+
        '<img alt="" src="'+esc(root.CWContent.portrait(c.art || 'grimoire'))+'"><span><b>'+esc(c.title)+
        '</b><small>'+esc(summary)+'</small></span><i aria-hidden="true">›</i></button>';
    });
    return {
      kicker: (data.profile?.name || 'Apprentice')+' · Volume I',
      title:'Wizard’s Journal',
      body:'<nav class="journal-index" aria-label="Journal chapters">'+links.join('')+'</nav>',
      footer:button('open','Career','','career')+button('open','Collection','','collection')+button('close','Back','cw-primary')
    };
  }
  function act(context) {
    const chapter = chapters.get(context.detail);
    return chapter?.act?.(context);
  }
  const api = { register, view, act, has:key=>chapters.has(key) };
  root.CWJournal = api;
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);
