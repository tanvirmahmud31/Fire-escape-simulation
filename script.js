// 1. Data and constants
const GRID_SIZE = 20;
const CELL_TYPE = { SAFE: 0, WALL: 1, PERSON: 2, EXIT: 3, FIRE: 4 };
const TYPE_NAME_MAP = { 1: 'Wall (W)', 2: 'Person (P)', 3: 'Exit (E)', 4: 'Fire (F)' };

let grid = [];
let personPositions = [];
let firePositions = [];
let exitPositions = [];
let currentMode = CELL_TYPE.PERSON;

// 2. UI Elements
const gridContainer = document.getElementById('grid-container');
const startButton = document.getElementById('startButton');
const resetButton = document.getElementById('resetButton');
const statusMessage = document.getElementById('statusMessage');
const resultsDiv = document.getElementById('results');
const placementModeRadios = document.querySelectorAll('input[name="placementMode"]');

// 3. A* Algorithm (Manhattan Distance)
const heuristic = (p1, p2) => Math.abs(p1.r - p2.r) + Math.abs(p1.c - p2.c);

class Node {
    constructor(r, c, goal) {
        this.r = r; this.c = c;
        this.g = Infinity;
        this.h = goal ? heuristic(this, goal) : 0;
        this.f = Infinity;
        this.parent = null;
    }
    static equals(n1, n2) { return n1.r === n2.r && n1.c === n2.c; }
}

function aStar(start, goal) {
    if (!start || !goal) return { path: null, distance: Infinity };
    if (grid[start.r][start.c] === CELL_TYPE.WALL || grid[start.r][start.c] === CELL_TYPE.FIRE ||
        grid[goal.r][goal.c] === CELL_TYPE.WALL || grid[goal.r][goal.c] === CELL_TYPE.FIRE) {
        return { path: null, distance: Infinity };
    }

    let openSet = [], closedSet = new Set(), nodes = {};
    const getNode = (r, c) => nodes[`${r},${c}`] || (nodes[`${r},${c}`] = new Node(r, c, goal));
    const startNode = getNode(start.r, start.c);
    startNode.g = 0; startNode.f = startNode.h; openSet.push(startNode);

    while (openSet.length > 0) {
        let current = openSet.sort((a, b) => a.f - b.f).shift();
        if (Node.equals(current, goal)) {
            let path = [];
            let temp = current;
            while (temp.parent) { path.push({ r: temp.r, c: temp.c }); temp = temp.parent; }
            path.reverse();
            return { path, distance: current.g };
        }

        closedSet.add(`${current.r},${current.c}`);
        const neighbors = [ {dr:-1,dc:0},{dr:1,dc:0},{dr:0,dc:-1},{dr:0,dc:1} ];

        for (const {dr, dc} of neighbors) {
            const nr = current.r + dr, nc = current.c + dc;
            if (nr < 0 || nr >= GRID_SIZE || nc < 0 || nc >= GRID_SIZE) continue;
            if (closedSet.has(`${nr},${nc}`)) continue;
            if (grid[nr][nc] === CELL_TYPE.WALL || grid[nr][nc] === CELL_TYPE.FIRE) continue;

            const neighbor = getNode(nr, nc);
            const tentative_gScore = current.g + 1;
            if (tentative_gScore < neighbor.g) {
                neighbor.parent = current;
                neighbor.g = tentative_gScore;
                neighbor.f = neighbor.g + neighbor.h;
                if (!openSet.some(n => Node.equals(n, neighbor))) openSet.push(neighbor);
            }
        }
    }
    return { path: null, distance: Infinity };
}

// 4. UI Rendering
function updateStatus(message, type='info') {
    statusMessage.textContent = message;
    let classString = 'p-3 rounded-lg text-sm mb-4 ';
    if(type==='info') classString += 'bg-yellow-100 border border-yellow-300 text-yellow-800';
    else if(type==='success') classString += 'bg-green-100 border border-green-300 text-green-800';
    else classString += 'bg-red-100 border border-red-300 text-red-800';
    statusMessage.className = classString;
}

function updateCellUI(r, c, type){
    const cellElement = gridContainer.querySelector(`[data-r="${r}"][data-c="${c}"]`);
    if(!cellElement) return;

    cellElement.classList.remove(...Array.from({length:5},(_,i)=>`cell-${i}`),'cell-path');
    cellElement.classList.add(`cell-${type}`);
    cellElement.textContent = '';
    if(type === CELL_TYPE.PERSON){
        const index = personPositions.findIndex(p=>p.r===r && p.c===c);
        cellElement.textContent = `P${index+1}`;
    } else if(type === CELL_TYPE.EXIT){
        const index = exitPositions.findIndex(p=>p.r===r && p.c===c);
        cellElement.textContent = `E${index+1}`;
    } else if(type===CELL_TYPE.WALL) cellElement.textContent='W';
    else if(type===CELL_TYPE.FIRE) cellElement.textContent='F';
}

function togglePosition(r,c,type){
    let targetArray, otherArrays;
    if(type===CELL_TYPE.PERSON) { targetArray=personPositions; otherArrays=[firePositions, exitPositions]; }
    else if(type===CELL_TYPE.FIRE) { targetArray=firePositions; otherArrays=[personPositions, exitPositions]; }
    else { targetArray=exitPositions; otherArrays=[personPositions, firePositions]; }

    const index = targetArray.findIndex(p=>p.r===r && p.c===c);
    if(index>-1){ targetArray.splice(index,1); grid[r][c]=CELL_TYPE.SAFE; }
    else {
        const currentCellType=grid[r][c];
        if(currentCellType!==CELL_TYPE.SAFE){
            if(currentCellType===CELL_TYPE.WALL) return;
            updateStatus(`This cell already has ${TYPE_NAME_MAP[currentCellType]}. Change mode.`, 'error'); 
            return;
        }
        targetArray.push({r,c}); grid[r][c]=type;
    }
    renderGrid();
    enableStartButton(personPositions.length>0 && exitPositions.length>0);
}

function handleCellClick(e,r,c){
    const currentCellType = grid[r][c];
    if(e.ctrlKey || e.metaKey){
        if(currentCellType===CELL_TYPE.WALL) grid[r][c]=CELL_TYPE.SAFE;
        else if(currentCellType===CELL_TYPE.SAFE) grid[r][c]=CELL_TYPE.WALL;
        else updateStatus(`Cannot place a wall on a person, exit, or fire.`, 'error');
        renderGrid(); return;
    }
    if(currentCellType===currentMode || currentCellType===CELL_TYPE.SAFE) togglePosition(r,c,currentMode);
    else updateStatus(`This cell already has ${TYPE_NAME_MAP[currentCellType]}. Change mode.`, 'error');
}

function renderGrid(){ 
    for(let r=0;r<GRID_SIZE;r++){ 
        for(let c=0;c<GRID_SIZE;c++){ 
            updateCellUI(r,c,grid[r][c]); 
        } 
    } 
}

function createGrid(){
    gridContainer.innerHTML=''; 
    grid=Array.from({length:GRID_SIZE},()=>Array(GRID_SIZE).fill(CELL_TYPE.SAFE));
    personPositions=[]; firePositions=[]; exitPositions=[];
    for(let r=0;r<GRID_SIZE;r++){ 
        for(let c=0;c<GRID_SIZE;c++){
            const cell=document.createElement('div'); 
            cell.classList.add('cell',`cell-${CELL_TYPE.SAFE}`);
            cell.dataset.r=r; cell.dataset.c=c; 
            cell.addEventListener('click', e=>handleCellClick(e,r,c));
            gridContainer.appendChild(cell);
        }
    }
    updateStatus("Set person and exit to start.");
    enableStartButton(false);
}

function enableStartButton(enabled){ startButton.disabled = !enabled; }

// 5. Simulation
function runSimulation(){
    if(personPositions.length===0 || exitPositions.length===0){ 
        updateStatus("At least one person and one exit are required.", 'error'); 
        return; 
    }
    gridContainer.querySelectorAll('.cell-path').forEach(el=>el.classList.remove('cell-path'));
    resultsDiv.innerHTML=''; let overallSuccess=true;

    personPositions.forEach((person, personIndex)=>{
        const personId = personIndex+1; const personPaths=[];
        exitPositions.forEach((exit, exitIndex)=>{
            const result=aStar(person,exit);
            personPaths.push({exit,distance:result.distance,path:result.path,exitId:exitIndex+1});
        });
        personPaths.sort((a,b)=>a.distance-b.distance);
        const bestPath=personPaths.find(p=>p.path!==null);
        let resultHTML=`<div class="p-3 my-2 border rounded-lg shadow-sm ${bestPath?'border-indigo-200 bg-indigo-50':'border-red-200 bg-red-50'}"><p class="font-bold text-base text-gray-900">Person #${personId}:</p>`;
        if(bestPath){
            bestPath.path.forEach(pos=>{
                const cellElement=gridContainer.querySelector(`[data-r="${pos.r}"][data-c="${pos.c}"]`);
                if(cellElement && grid[pos.r][pos.c]!==CELL_TYPE.PERSON && grid[pos.r][pos.c]!==CELL_TYPE.EXIT) cellElement.classList.add('cell-path');
            });
            resultHTML+=`<p class="text-green-700 font-semibold">✓ Best safe exit: E${bestPath.exitId}</p>
                         <p class="text-green-700">Minimum safe distance: ${bestPath.distance} steps</p>`;
        } else { overallSuccess=false; resultHTML+=`<p class="text-red-700 font-semibold">✗ No safe path available.</p>`; }

        resultHTML+=`<details class="mt-2"><summary class="text-xs text-gray-500 cursor-pointer hover:text-gray-700">All possible exit distances</summary><ul class="list-disc ml-6 text-xs mt-1 space-y-0.5">`;
        personPaths.forEach(p=>{ const distanceText = p.distance===Infinity?`<span class="text-red-500 font-medium">Impossible/Blocked</span>`:`${p.distance} steps`; resultHTML+=`<li>E${p.exitId}: ${distanceText}</li>`; });
        resultHTML+=`</ul></details></div>`; resultsDiv.innerHTML+=resultHTML;
    });

    if(overallSuccess && personPositions.length>0) updateStatus("Safe paths found for all persons.", 'success');
    else if(personPositions.length>0) updateStatus("No safe path available for some/all persons.", 'error');
}

function resetSimulation(){
    personPositions=[]; firePositions=[]; exitPositions=[]; currentMode=CELL_TYPE.PERSON;
    document.querySelector('input[name="placementMode"][value="2"]').checked=true;
    resultsDiv.innerHTML='<p class="text-gray-500">Results will appear here.</p>';
    createGrid();
}

// 6. Event Listeners
placementModeRadios.forEach(radio=>{
    radio.addEventListener('change', e=>{
        currentMode=parseInt(e.target.value); 
        const modeNameMap={2:'Person',4:'Fire',3:'Exit'}; 
        updateStatus(`Placement mode: ${modeNameMap[currentMode]} active.`);
    }); 
});
startButton.addEventListener('click', runSimulation);
resetButton.addEventListener('click', resetSimulation);
createGrid();
