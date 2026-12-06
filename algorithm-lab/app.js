const $ = id => document.getElementById(id);
let KEY = timedMode ? 'dju-algorithm-lab-timed-v1' : 'dju-algorithm-lab-v1';
let problems=[], index=0, worker=null, ready=false, busy=false, timer=null, token=0, job=null;
let saved={answers:{},passed:{},student:'',index:0};
try { const item=JSON.parse(localStorage.getItem(KEY)); if(item) saved={...saved,...item}; } catch (_) {}
let language=['python','c','java'].includes(saved.language)?saved.language:'python';
let chapter=timedMode ? 6 : 1;
const orderedChapter = value => problems.filter(p=>(p.chapter||1)===value&&!LAB_DUPLICATES[p.id]&&(timedMode||!LAB_RETIRED[p.id])).sort((a,b)=>value>=6?a.examOrder-b.examOrder:Number(!!b.exercise)-Number(!!a.exercise));
const chapterProblems = () => orderedChapter(chapter);
const firstInChapter = value => problems.indexOf(orderedChapter(value)[0]);
const answerKey = id => language==='python'?id:language+':'+id;
const starter = (p, lang = language) => lang==='java'?javaView(p).starter:lang==='c'?C_PROBLEMS[p.id].starter:p.starter;
const languageName = () => ({python:'Python',c:'C',java:'Java'})[language];
const expectedText=(p,value)=>p.exactInteger?String(value):JSON.stringify(value);
function persist(){try{localStorage.setItem(KEY,JSON.stringify(saved));}catch(_){$('result').textContent=T('브라우저 저장 공간을 사용할 수 없습니다. 답안을 내려받아 보관하세요.');}}
function setResult(text,kind=''){ $('result').textContent=messageText(text); $('result').className=kind; }
function controls(){
  const timedLocked = timedMode && !timedIsActive();
  const editLocked = busy || !cloud.session || cloud.expired || timedLocked;
  customControls(); aiHintControls();
  $('reminder-judge').disabled = $('judge').disabled = $('sample').disabled = !ready || editLocked;
  $('stop').hidden = !busy;
  $('reset').disabled = timedLocked;
  $('code').readOnly = editLocked;
  if (editor) editor.setOption('readOnly', editLocked);
  for (const id of ['language','chapter','ui-language','clear-browser']) $(id).disabled = busy;
  for (const id of ['indent-more','indent-less','indent-align','editor-undo']) $(id).disabled = busy || timedLocked;
  document.body.classList.toggle('busy', busy);
}
function boot(){
  if(worker) worker.terminate(); clearTimeout(timer); ready=false;busy=false;controls();$('engine').textContent=language==='java'?T('Java 준비 중… (첫 실행은 시간이 걸릴 수 있습니다.)'):language==='c'?T('C 준비 중… (첫 실행 약 60MB)'):T('Python 준비 중…');$('retry').hidden=true;
  worker=new Worker(language==='java'?'java-worker.js?v=20261115-ch9-pair-reviewed':language==='c'?'c-worker.js?v=20261115-ch9-pair-reviewed':'worker.js?v=20261115-ch9-pair-reviewed');
  const mine=worker;
  timer=setTimeout(()=>{if(worker!==mine)return;mine.terminate();$('engine').textContent=T('연결 지연');$('retry').hidden=false;setResult(languageName()+T('을 불러오지 못했습니다. 인터넷 연결을 확인하고 다시 연결을 눌러주세요.'),'error');},180000);
  worker.onmessage=({data})=>{
    if(worker!==mine)return;
    if(data.type==='ready'){clearTimeout(timer);ready=true;$('engine').textContent='● '+languageName()+T(' 실행 준비 완료');controls();return;}
    if(data.type==='boot-error'){clearTimeout(timer);$('engine').textContent=T('연결 실패');$('retry').hidden=false;setResult(languageName()+T(' 실행 환경을 받지 못했습니다. 다시 연결을 눌러주세요.'),'error');return;}
    if(data.type==='phase'&&job&&data.token===job.token){
      if(data.phase==='run'){armTimeout(language==='java'?15000:6000);setResult(languageName()+T(job.mode==='custom'?' 직접 입력 실행 중…':' 실행·채점 중…'));}
      else setResult(languageName()+T(' 컴파일 중…'));
    }
    if(data.type==='result'&&job&&data.token===job.token){clearTimeout(timer);busy=false;controls();finish(data.report);}
  };
  worker.onerror=()=>{clearTimeout(timer);busy=false;ready=false;controls();$('retry').hidden=false;$('engine').textContent=T('실행 환경 오류');setResult(T('실행 환경에 오류가 났습니다. 답안은 저장되어 있습니다. 다시 연결을 눌러주세요.'),'error');};
}
function renderNav(){
  $('problems').replaceChildren();
  for(const p of chapterProblems()){
    const i=problems.indexOf(p), b=document.createElement('button');
    const ok=timedMode ? timedSolved(p) : saved.passed[answerKey(p.id)]&&saved.passed[answerKey(p.id)].code===saved.answers[answerKey(p.id)];
    const badge=document.createElement('span');badge.className='problem-id';badge.textContent=displayedProblemId(p);const name=document.createElement('span');name.textContent=p.title+(p.practiceChallenge?(UI_EN?' · Extra practice':UI_ES?' · Práctica adicional':' · 추가 연습'):p.challenge?(UI_EN?' · Challenge':UI_ES?' · Desafío':' · 도전문제'):'');b.append(badge,name);b.className=(i===index?'active ':'')+(ok?'solved':'');
    b.onclick=()=>{if(!busy)moveToProblem(i);};$('problems').append(b);
  }
  const active=chapterProblems();
  const count=active.filter(p=>timedMode ? timedSolved(p) : saved.passed[answerKey(p.id)]&&saved.passed[answerKey(p.id)].code===saved.answers[answerKey(p.id)]).length;
  $('progress-bar').style.width=`${count/active.length*100}%`;
  $('progress').textContent=`${count} / ${active.length}${T(" 해결")}`;
  $('chapter-count').textContent=active.length;
  timedRefreshProgress();
}
function show(i){
  resetAIHint();
  clearErrorLine();
  i=problems.findIndex(p=>p.id===canonicalProblemId(problems[i].id));
  // A saved index or cloud restore may still point to a retired exercise.
  if(!timedMode&&LAB_RETIRED[problems[i].id])i=firstInChapter(problems[i].chapter||1);
  const target=problems[i], legacy=Object.keys(LAB_DUPLICATES).find(id=>LAB_DUPLICATES[id]===target.id);
  let restored=false;
  if(legacy&&saved.answers[answerKey(target.id)]===undefined&&saved.answers[answerKey(legacy)]!==undefined){
    saved.answers[answerKey(target.id)]=saved.answers[answerKey(legacy)];restored=true;
    cloudDraft(target.id,language,saved.answers[answerKey(target.id)]);
  }
  index=i;saved.index=i;persist();const p=problems[i];
  chapter=p.chapter||1;$('chapter').value=chapter;
  saved.chapterIndices={...saved.chapterIndices,[chapter]:i};persist();
  $('chapter-caption').textContent=(UI_ES?'TEMA ':UI_EN?'CHAPTER ':'CHAPTER ')+String(chapter).padStart(2,'0');
  $('chapter-resources').hidden=chapter!==2;
  $('chapter-resources').querySelector('a').href='chapter-02-guide.html?lang='+UI_LOCALE;
  $('chapter-note').textContent=chapter===6?(UI_EN?'Stair climbing and maximum subarray + 1 challenge':UI_ES?'Escaleras y subarreglo máximo + 1 desafío':'계단 오르기·연속 부분합 + 도전 1문제'):chapter===7?(UI_EN?'Subset sums and graph coloring + 4 challenges':UI_ES?'Sumas de subconjuntos y coloreado + 4 desafíos':'목표 합·그래프 색칠 + 도전 4문제'):chapter>=8?(UI_EN?'Final exam: Chapters 6–10, 15 topics / 10 on the exam':UI_ES?'Examen final: capítulos 6–10, 15 temas / 10 en el examen':'기말 범위 6~10장 · 15문제 중 10개 출제 · 8-4·9-4·10-4 제외'):chapter>=3?(UI_EN?'PPTX coding exercises / Python / C / Java':T('연습문제 작성형 / Python·C·Java 구현')):chapter===2?(UI_EN?'Loops / permutations / combinations / subsets':T('반복문 / 순열·조합 / 부분집합')):(UI_EN?'Search / operation counts / complexity':T('탐색 / 연산 횟수 / 복잡도'));
  if(timedMode) $('chapter-note').textContent='6~10장 각 1~3번 · 2시간 실전 연습';
  const url=new URL(location.href);url.searchParams.set('chapter',chapter);url.searchParams.set('problem',displayedProblemId(p));url.searchParams.set('code',language);url.searchParams.delete('scope');history.replaceState(null,'',url);
  $('title').textContent=p.title;$('meta').textContent=(p.finalExam||p.practiceChallenge)?`${p.section}${p.slides?' · PPTX '+p.slides:''} · ${UI_EN?'Code execution only':'코드 실행 결과로 평가'}`:`${p.exercise?p.section:p.id+' · '+p.section} · ${p.exercise?'PPTX':p.chapter===2?(UI_EN?"Detailed PPT":"상세해설 PPT"):"PPT"} ${p.slides}`;$('level').textContent=p.challenge?(UI_EN?'Challenge':UI_ES?'Desafío':'도전문제'):p.level;
  const view=language==='java'?javaView(p):language==='c'?C_PROBLEMS[p.id]:p;
  $('statement').textContent=view.statement;$('hint').textContent=view.hint;editor.setOption('mode',language==='java'?'text/x-java':language==='c'?'text/x-csrc':'python');setCode(saved.answers[answerKey(p.id)]??starter(p),true);
  $('editor-label').textContent=language==='java'?'Solution.java':p.function+(language==='c'?'.c':'.py');$('editor-language').textContent=language==='java'?'Java 8':language==='c'?'C / C11':'Python 3';
  const instructions=problemFunctionInstructions(p,language,view,UI_EN);
  $('instructions').textContent=T(commonFunctionHelp(language,UI_EN));
  $('statement').textContent=view.statement.replaceAll('Python 또는 C 중 하나로',languageName()+'로').replaceAll('Python 또는 C',languageName()).replaceAll('Python or C',languageName()).replaceAll('Python o C',languageName())+((p.finalExam||p.practiceChallenge)?'':'\n\n'+(UI_EN?'Inputs and return value':T('함수 입출력'))+'\n'+instructions);
  $('method-note').hidden=timedMode||p.requiredApproach!=='bottom-up';
  if(!timedMode){
    if (CH7_STEPS[p.id]) $('statement').textContent=chapterSevenDescription(p,view);
    renderChapterSeven(p);
  }
  if(p.requiredApproach==='bottom-up'){
    $('method-title').textContent=UI_EN?'Required approach: bottom-up (iteration)':UI_ES?'Método requerido: de abajo hacia arriba (iteración)':'작성 방식: 바텀업(반복문)';
    $('method-detail').textContent=UI_EN?'Use 1 <= n <= 90. For n=1 return 1. Otherwise set dp[1]=1, dp[2]=2, then loop from 3 to n.':UI_ES?'Usa 1 <= n <= 90. Para n=1 devuelve 1. En otro caso, usa dp[1]=1, dp[2]=2 y un bucle desde 3 hasta n.':'n은 1~90입니다. 1칸은 1가지, 2칸은 2가지입니다. n=1이면 1을 반환하고, 그 외에는 dp[1]=1, dp[2]=2에서 시작해 3부터 반복하세요.';
  }
  const examples = practiceExamplesForProblem(p);
  const targetExamples = $('examples');
  targetExamples.replaceChildren();
  let remainingExamples = null;
  if(timedMode){
    $('example-heading').textContent='입출력 예시 '+examples.length+'개';
    if(examples.length>3){
      remainingExamples=document.createElement('details');
      remainingExamples.className='timed-remaining-examples';
      const caption=document.createElement('summary');
      caption.textContent='예시 4~'+examples.length+'번 더 보기';
      remainingExamples.append(caption);
    }
  }
  for(const [j,t] of examples.entries()){
    const pre=document.createElement('pre');
    pre.textContent=formatProblemExample(p,t,language,view,j+1,UI_EN);
    (j>=3&&remainingExamples?remainingExamples:targetExamples).append(pre);
  }
  if(remainingExamples)targetExamples.append(remainingExamples);
  renderCustomInputs(p);
  if (!timedMode) {
    renderPracticeHints(p);
    renderAIHints();
    renderStudy(p);
  }
  syncPracticeLayout(p);
  $('case-results').replaceChildren();$('repair-note').hidden=true;$('next').hidden=true;setResult(restored?T('기존 중복 문제의 답안을 불러왔습니다. PPTX 조건으로 채점하기를 눌러 확인하세요.'):T('코드를 작성한 뒤 예시 실행 또는 채점하기를 누르세요.'));renderNav();
  timedUpdate();
  timedReviewResult();
}
function armTimeout(ms){
  clearTimeout(timer);timer=setTimeout(()=>{if(job&&job.mode==='judge')cloudAttempt(job,{error:T('시간 제한 초과')});busy=false;ready=false;worker.terminate();controls();$('retry').hidden=false;$('engine').textContent=T('실행 중단');setResult(T('시간 제한을 넘겨 중단했습니다. 반복 조건과 변수 갱신을 확인하세요. 답안을 수정한 뒤 다시 연결을 눌러주세요.'),'error');},ms);
}
function run(mode){
  if(!cloud.session||cloud.expired){requirePracticeAccount();return;}
  if(timedMode&&!timedIsActive())return;
  clearErrorLine();
  $('execution-results').open=true;
  if(!ready||busy)return;const p=problems[index];const code=getCode();
  let customArgs;
  if(mode==='custom'){try{customArgs=customArgsFromUI(p);$('custom-input-error').textContent='';}catch(error){$('custom-input-error').textContent=error.message;return;}}
  customCompleted=false;
  saved.answers[answerKey(p.id)]=code;persist();busy=true;controls();$('next').hidden=true;$('case-results').replaceChildren();setResult(mode==='custom'?customLabel('직접 입력 실행 중…','Running your input…','Ejecutando tu entrada…'):mode==='sample'?T('공개 예시 실행 중…'):T('전체 검사로 채점 중…'));
  job={token:++token,pid:p.id,index,mode,code,language,...(mode==='custom'?{args:customArgs}:{})};
  if(mode==='judge')rememberJudgedAnswer(job);
  armTimeout(language==='java'?180000:language==='c'?60000:6000);
  worker.postMessage({token:job.token,mode,code,problem:p,cases:mode==='custom'?[{args:customArgs}]:mode==='sample'?practiceExamplesForProblem(p):p.tests});
}
function finish(report){
  if(timedMode&&!timedIsActive())return;
  if(report.normalizedCount){
    job.code=report.normalizedCode;setCode(job.code);saved.answers[answerKey(job.pid)]=job.code;persist();
    $('repair-note').textContent=`${T("붙여넣기에 섞인 특수 공백 ")}${report.normalizedCount}${T("개를 정리했습니다. 문자열과 주석은 그대로 유지했습니다.")}`;
    $('repair-note').hidden=false;renderNav();
  }
  if(job.mode==='custom'){finishCustom(report);return;}
  rememberJudgedAnswer(job);
  rememberHintRun(report);
  cloudAttempt(job,report);
  if(timedMode)timedRecordResult(job,report);
  if(report.error){
    const error=report.errorSummary||report.error;
    setResult(timedMode&&job.mode==='judge'
      ? timedGradeText(report.passed||0,report.total||problems[job.index].tests.length)+'\n'+error : error,'error');
    for(const [i,detail] of (report.diagnostics||[]).entries())showDiagnostic(detail,job.code,i===0?report.rawError||'':'');
    return;
  }
  const success=report.passed===report.total;
  if(problems[job.index].exercise){const note=document.createElement('p');note.className='notice';note.textContent=T(problems[job.index].chapter<=3?'실행 결과 검사입니다. 자기 코드의 시간 복잡도 설명은 아래 작성란에서 점검하세요.':'실행 결과 검사입니다. 알고리즘 사용 조건과 풀이·경계·복잡도 설명은 아래 작성란과 풀이 예시로 별도 점검하세요.');$('case-results').append(note);}
  for(const r of report.rows){if(timedMode&&!r.public)continue;const row=document.createElement('p');row.textContent=`${r.ok?'✓':'✗'} ${r.public?T('공개 예시'):T('추가 검사')} ${r.number}${r.ok?T(' 통과'):T('\n입력: ')+r.input+'\n'+messageText(r.message)}`;$('case-results').append(row);if(r.diagnostic)showDiagnostic(r.diagnostic,job.code);}
  for(const [i,detail] of (report.diagnostics||[]).entries())showDiagnostic(detail,job.code,i===0?report.compilerLog||'':'');
  if(job.mode==='sample'){
    setResult(timedMode ? '공개 예시 '+report.passed+'/'+report.total+'개 통과. 채점하면 '+timedPoints(report.passed/report.total)+'점입니다.'
      : `${T("예시 ")}${report.passed}/${report.total}${T(" 통과. 전체 검사는 채점하기로 확인하세요.")}`,success?'success':'error');
    return;
  }
  if(success){
    saved.passed[answerKey(job.pid)]={code:job.code,passed:report.passed,total:report.total,at:new Date().toISOString()};persist();renderNav();
    const all=!timedMode&&chapterProblems().every(p=>saved.passed[answerKey(p.id)]&&saved.passed[answerKey(p.id)].code===saved.answers[answerKey(p.id)]);
    setResult(timedMode?timedGradeText(report.passed,report.total):all?(UI_EN?`🎉 Chapter ${chapter}: all ${chapterProblems().length} problems solved! Download your answers in Settings.`:(T("🎉 ")+(chapter)+T("강 ")+(chapterProblems().length)+T("문제를 모두 해결했습니다! 설정에서 답안·결과를 내려받으세요."))):`${T("✅ 통과! ")}${report.passed}/${report.total}${T("개 검사 성공.")}`, 'success');
    const ordered=chapterProblems(), position=ordered.findIndex(p=>p.id===job.pid);
    const unsolved=p=>!(saved.passed[answerKey(p.id)]&&saved.passed[answerKey(p.id)].code===saved.answers[answerKey(p.id)]);
    const candidate=ordered.slice(position+1).find(unsolved)||ordered.find(unsolved);
    const next=problems.indexOf(candidate);
    if(!timedMode&&next>=0){$('next').hidden=false;$('next').onclick=()=>moveToProblem(next);}
  }else{
    delete saved.passed[answerKey(job.pid)];persist();renderNav();
    setResult(timedMode?timedGradeText(report.passed,report.total)+'\n아래에서 통과하지 못한 예시를 확인하세요.'
      : `${T("다시 도전해 보세요. ")}${report.passed}/${report.total}${T("개 검사 통과. 아래에서 실패한 입력과 반환값을 확인하세요.")}`,'error');
  }
}
$('code').addEventListener('input',()=>{invalidateCustomResult();saved.answers[answerKey(problems[index].id)]=$('code').value;persist();renderNav();cloudDraft(problems[index].id,language,$('code').value);});
$('custom-run').onclick=()=>run('custom');
$('judge').onclick=()=>run('judge');$('sample').onclick=()=>run('sample');$('retry').onclick=boot;
$('stop').onclick=()=>{if(job&&job.mode==='judge')cloudAttempt(job,{error:T('사용자가 실행을 중단했습니다.')});worker.terminate();clearTimeout(timer);busy=false;ready=false;controls();$('engine').textContent=T('사용자가 중단함');$('retry').hidden=false;setResult(T('실행을 중단했습니다. 답안을 수정하고 다시 연결을 눌러주세요.'));};
$('reset').onclick=()=>{if(busy||(timedMode&&!timedIsActive()))return;if(confirm(T('이 문제의 답안을 처음 상태로 되돌릴까요?'))){delete saved.answers[answerKey(problems[index].id)];delete saved.passed[answerKey(problems[index].id)];show(index);}};
$('student').value=saved.student;$('student').oninput=()=>{saved.student=$('student').value;persist();};
$('download').onclick=()=>{
  if (timedMode) return timedDownload();
  const rows=chapterProblems().map(p=>({id:p.id,title:p.title,chapter,language,study:p.exercise?studyEntry(p):undefined,code:saved.answers[answerKey(p.id)]??starter(p),solved:!!(saved.passed[answerKey(p.id)]&&saved.passed[answerKey(p.id)].code===saved.answers[answerKey(p.id)]),result:saved.passed[answerKey(p.id)]?{passed:saved.passed[answerKey(p.id)].passed,total:saved.passed[answerKey(p.id)].total,at:saved.passed[answerKey(p.id)].at}:null}));
  const archivedAnswers=Object.entries(LAB_DUPLICATES).filter(([oldId,newId])=>problems.find(p=>p.id===newId)?.chapter===chapter&&saved.answers[answerKey(oldId)]!==undefined).map(([id,canonicalId])=>({id,canonicalId,language,code:saved.answers[answerKey(id)],result:saved.passed[answerKey(id)]||null}));
  for(const [id,oldChapter] of Object.entries(LAB_RETIRED))if(oldChapter===chapter&&saved.answers[answerKey(id)]!==undefined)archivedAnswers.push({id,retired:true,language,study:studyEntry({id}),code:saved.answers[answerKey(id)],result:saved.passed[answerKey(id)]||null});
  const output={archivedAnswers,language,chapter,course:UI_EN?`Algorithms Chapter ${chapter}`:(T("알고리즘 ")+(chapter)+T("장 코딩 실습")),student:saved.student,exportedAt:new Date().toISOString(),solved:rows.filter(r=>r.solved).length,total:rows.length,answers:rows};
  const url=URL.createObjectURL(new Blob([JSON.stringify(output,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=`${T("알고리즘_")}ch${chapter}_${language}_${(saved.student||T('이름미입력')).replace(/[^가-힣a-zA-Z0-9_-]/g,'_')}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
$('language').value=language;
$('language').onchange=()=>{
  if(busy)return;
  const requested=$('language').value;$('language').value=language;
  requestPracticeMove(()=>{language=requested;$('language').value=language;saved.language=language;persist();show(index);boot();});
};
$('chapter').onchange=()=>{
  if(busy){$('chapter').value=chapter;return;}
  const requested=Number($('chapter').value);
  $('chapter').value=chapter;
  const previous=saved.chapterIndices?.[requested];
  moveToProblem(Number.isInteger(previous)&&(problems[previous]?.chapter||1)===requested?previous:firstInChapter(requested));
};
// Capture links before show() updates the URL or cloud restore changes selection.
const entryParams=new URLSearchParams(location.search);
initEditor();
initCloudUI();
initTimedPractice();
const finalBank='final-problems.json?v=20261115-ch9-pair-reviewed';
const banks=timedMode?[finalBank]:['problems.json?v=20261011-ch4-scope','chapter-02.json?v=20260922-detailed-lecture','exercise-problems.json?v=20261012-progressive',finalBank,'challenge-problems.json?v=20261103-ch7-challenges'];
Promise.all(banks.map(file=>fetch(file).then(r=>{if(!r.ok)throw new Error();return r.json();}))).then(async chapters=>{
  const data=timedMode?timedProblems(chapters.flat()):chapters.flat();
  if(timedMode&&(data.length!==15||new Set(data.map(p=>p.displayId)).size!==15))throw Error('Practice problem scope');
  for(const p of data){
    if(p.c)C_PROBLEMS[p.id]={...p.c};
    localizeProblem(p);
    if(UI_LOCALE!=='ko'){
      for(const field of ['statement','hint','result'])if(C_PROBLEMS[p.id][field])C_PROBLEMS[p.id][field]=T(C_PROBLEMS[p.id][field]);
      // Only supplied starter comments are localized; saved student code is untouched.
      p.starter=p.starter.replace('# 여기에 코드를 작성하세요.',UI_EN?'# Write your code here.':'# Escribe tu código aquí.');
      C_PROBLEMS[p.id].starter=C_PROBLEMS[p.id].starter.replace(/\/\/ (?:여기에 코드를 작성하세요\. 아래 임시 결과를 수정하세요\.|TODO: 문제 설명에 따라 구현하세요\.|TODO: 문제의 조건에 맞게 구현하세요\.)/g,UI_EN?'// Write your code here.':'// Escribe tu código aquí.');
    }
  }
  problems=data;index=Math.min(Math.max(0,saved.index||0),data.length-1);show(index);
  editor.setOption('readOnly',true);await cloudInit();
  if(['c','python','java'].includes(entryParams.get('code'))){language=entryParams.get('code');saved.language=language;$('language').value=language;}
  const linkedChapter=Number(entryParams.get('chapter'));
  const requestedChapter=linkedChapter===11?10:linkedChapter;
  const linkedProblem=entryParams.get('problem');
  const requestedIndex=timedMode?problems.findIndex(p=>p.displayId===linkedProblem||p.id===linkedProblem):findLinkedProblem(problems,linkedProblem,requestedChapter);
  if(requestedIndex>=0)index=requestedIndex;
  else if(requestedChapter >= (timedMode?6:1) && requestedChapter<=10)index=firstInChapter(requestedChapter);
  if(index<0)index=0;
  show(index);boot();requirePracticeAccount();
}).catch(()=>{
  const message=T('문제 파일을 불러오지 못했습니다. 페이지를 새로고침하세요.');
  setResult(message,'error');
  if(timedMode){timed.note=message;timedUpdate();}
});
