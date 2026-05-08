let funcionarios = [];
let funcionariosFiltered = [];
let plantoes = [];
let currentMonth = new Date().getMonth();
let currentYear = new Date().getFullYear();
let selectedFuncionarioToDelete = null;
let dadosCarregados = false;

// ========================
// 1. INICIALIZAÇÃO
// ========================

document.addEventListener('DOMContentLoaded', async () => {
    lucide.createIcons();
    updateDateDisplay();
    
    // Carrega os dados do servidor (que vem do Excel)
    await loadData();
    
    // Atualiza os filtros do calendário
    updateCalendarFilters();
    
    // Renderiza a primeira view
    showView('dashboard');
    
    // Seta o mês atual no calendário
    renderCalendar();
});

async function loadData() {
    try {
        const res = await fetch('/api/escala');
        const dados = await res.json();
        
        funcionarios = dados.funcionarios || [];
        
        // Criar plantões fictícios para demonstração se não existirem
        if (!plantoes.length) {
            generateSamplePlantoes();
        }
        
        funcionariosFiltered = [...funcionarios];
        dadosCarregados = true;
        
        return dados;
    } catch (error) {
        console.error('Erro ao carregar dados:', error);
        return null;
    }
}

function generateSamplePlantoes() {
    const horarios = ['06:00 - 18:00', '18:00 - 06:00', '08:00 - 17:00', 'Plantão 24h', 'Folga'];
    const regioes = ['Norte', 'Sul', 'Leste', 'Oeste', 'Centro'];
    
    plantoes = [];
    const today = new Date();
    
    for (let i = 0; i < 60; i++) {
        const date = new Date(today);
        date.setDate(today.getDate() + i);
        
        const f = funcionarios[i % funcionarios.length];
        if (!f) continue;
        
        plantoes.push({
            id: i,
            funcionarioId: f.id,
            data: date.toISOString().split('T')[0],
            horario: horarios[i % horarios.length],
            regiao: f.regiao || regioes[i % regioes.length], // Pegar a região do funcionário se disponível
            tipo: horarios[i % horarios.length]
        });
    }
}

// ========================
// 2. NAVEGAÇÃO
// ========================

function showView(view) {
    document.querySelectorAll('.view-section').forEach(el => el.classList.add('hidden'));
    document.getElementById(`view-${view}`).classList.remove('hidden');
    
    document.querySelectorAll('.nav-btn').forEach(el => {
        el.classList.remove('bg-blue-500/20', 'text-blue-400', 'border', 'border-blue-500/30');
        el.classList.add('text-gray-300', 'hover:bg-white/5');
    });
    
    const activeNav = document.getElementById(`nav-${view}`);
    if (activeNav) {
        activeNav.classList.remove('text-gray-300', 'hover:bg-white/5');
        activeNav.classList.add('bg-blue-500/20', 'text-blue-400', 'border', 'border-blue-500/30');
    }
    
    if (view === 'funcionarios') renderFuncionariosTable();
    if (view === 'dashboard') renderDashboard();
    if (view === 'resumo') renderResumo();
    if (view === 'calendario') renderCalendar();
    
    lucide.createIcons();
}

function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    sidebar.classList.toggle('-translate-x-full');
}

// ========================
// 3. DASHBOARD
// ========================

function renderDashboard() {
    if (!dadosCarregados) return;
    
    document.getElementById('stat-total-funcionarios').textContent = funcionarios.length;
    
    const regioes = new Set(funcionarios.map(f => f.regiao).filter(Boolean));
    document.getElementById('stat-regioes').textContent = regioes.size || '-'; // Updated to reflect unique regions based on funcionarios
    
    const horarios = new Set(funcionarios.map(f => f.horario).filter(Boolean));
    document.getElementById('stat-horarios').textContent = horarios.size || '-';
    
    document.getElementById('stat-alerta').textContent = '0';
    
    // Today's shifts
    const today = new Date().toISOString().split('T')[0];
    const todayShifts = plantoes.filter(p => p.data === today);
    
    const container = document.getElementById('today-shifts');
    if (todayShifts.length === 0) {
        container.innerHTML = '<p class="text-gray-500 text-sm text-center py-4">Nenhum plantão para hoje</p>';
    } else {
        container.innerHTML = todayShifts.map(s => {
            const f = funcionarios.find(fn => fn.id === s.funcionarioId);
            return `
                <div class="flex items-center gap-3 p-3 rounded-xl bg-slate-800/50 border border-slate-700/50">
                    <div class="w-8 h-8 rounded-full bg-blue-500/20 flex items-center justify-center text-sm font-bold text-blue-400">
                        ${f ? f.nome.charAt(0) : '?'}
                    </div>
                    <div class="flex-1 min-w-0">
                        <p class="text-sm font-medium truncate">${f ? f.nome : 'Desconhecido'}</p>
                        <p class="text-xs text-gray-500">${s.regiao} • ${s.horario}</p>
                    </div>
                    <span class="text-xs px-2 py-1 rounded-lg ${getShiftColor(s.horario)}">${s.horario}</span>
                </div>
            `;
        }).join('');
    }
    document.getElementById('today-date').textContent = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
}

function getShiftColor(horario) {
    if (horario.includes('06:00') || horario.includes('08:00')) return 'bg-amber-100 text-amber-800';
    if (horario.includes('18:00')) return 'bg-blue-100 text-blue-800';
    if (horario.includes('24h')) return 'bg-emerald-100 text-emerald-800';
    return 'bg-gray-200 text-gray-800';
}

// ========================
// 4. FUNCIONÁRIOS
// ========================

function renderFuncionariosTable() {
    const search = document.getElementById('search-funcionario')?.value.toLowerCase() || '';
    let filtered = funcionarios;
    
    if (search) {
        filtered = funcionarios.filter(f => 
            f.nome.toLowerCase().includes(search) ||
            (f.regiao && f.regiao.toLowerCase().includes(search)) ||
            (f.horario && f.horario.toLowerCase().includes(search))
        );
    }
    
    const container = document.getElementById('funcionarios-table-body');
    
    if (filtered.length === 0) {
        container.innerHTML = '<tr><td colspan="5" class="text-center text-gray-500 py-8">Nenhum funcionário encontrado</td></tr>';
        return;
    }
    
    container.innerHTML = filtered.map(f => `
        <tr class="border-b border-slate-700/30 hover:bg-slate-800/30 transition-colors group">
            <td class="p-4">
                <div class="flex items-center gap-3">
                    <div class="w-8 h-8 rounded-full bg-blue-500/20 flex items-center justify-center text-sm font-bold text-blue-400">
                        ${f.nome.charAt(0)}
                    </div>
                    <div>
                        <p class="font-medium text-sm">${f.nome}</p>
                    </div>
                </div>
            </td>
            <td class="p-4">
                <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-700/50 text-gray-300">
                    <i data-lucide="map-pin" class="w-3 h-3"></i>
                    ${f.regiao || '-'}
                </span>
            </td>
            <td class="p-4">
                <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-700/50 text-gray-300">
                    <i data-lucide="clock" class="w-3 h-3"></i>
                    ${f.horario || '-'}
                </span>
            </td>
            <td class="p-4 text-sm text-gray-400">${f.observacao || '-'}</td>
            <td class="p-4">
                <div class="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onclick="editFuncionario(${f.id})" class="p-2 rounded-lg hover:bg-slate-700 text-gray-400 hover:text-blue-400 transition-colors">
                        <i data-lucide="pencil" class="w-4 h-4"></i>
                    </button>
                    <button onclick="deleteFuncionario(${f.id})" class="p-2 rounded-lg hover:bg-slate-700 text-gray-400 hover:text-rose-400 transition-colors">
                        <i data-lucide="trash-2" class="w-4 h-4"></i>
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
    
    lucide.createIcons();
}

function filterFuncionarios() {
    renderFuncionariosTable();
}

// ========================
// 5. CALENDÁRIO
// ========================

function updateCalendarFilters() {
    const regioes = [...new Set(funcionarios.map(f => f.regiao).filter(Boolean))];
    const horarios = [...new Set(funcionarios.map(f => f.horario).filter(Boolean))];
    
    const selRegiao = document.getElementById('cal-filter-regiao');
    const selHorario = document.getElementById('cal-filter-horario');
    const selFuncionario = document.getElementById('cal-filter-funcionario');
    
    if (regioes.length) {
        selRegiao.innerHTML = '<option value="">Todas as Regiões</option>' + regioes.map(r => `<option value="${r}">${r}</option>`).join('');
    }
    if (horarios.length) {
        selHorario.innerHTML = '<option value="">Todos os Horários</option>' + horarios.map(h => `<option value="${h}">${h}</option>`).join('');
    }
    if (funcionarios.length) {
        selFuncionario.innerHTML = '<option value="">Todos os Funcionários</option>' + funcionarios.map(f => `<option value="${f.id}">${f.nome}</option>`).join('');
    }
}

function changeMonth(delta) {
    currentMonth += delta;
    if (currentMonth > 11) {
        currentMonth = 0;
        currentYear++;
    } else if (currentMonth < 0) {
        currentMonth = 11;
        currentYear--;
    }
    renderCalendar();
}

function renderCalendar() {
    const monthNames = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
    document.getElementById('calendar-month-year').textContent = `${monthNames[currentMonth]} ${currentYear}`;
    
    const firstDay = new Date(currentYear, currentMonth, 1).getDay();
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    const today = new Date().toISOString().split('T')[0];
    
    const filterRegiao = document.getElementById('cal-filter-regiao')?.value || '';
    const filterHorario = document.getElementById('cal-filter-horario')?.value || '';
    const filterFuncionario = document.getElementById('cal-filter-funcionario')?.value || '';
    
    let filteredPlantoes = plantoes.filter(p => {
        const pDate = new Date(p.data);
        return pDate.getMonth() === currentMonth && pDate.getFullYear() === currentYear;
    });
    
    if (filterRegiao) filteredPlantoes = filteredPlantoes.filter(p => p.regiao === filterRegiao);
    if (filterHorario) filteredPlantoes = filteredPlantoes.filter(p => p.horario === filterHorario);
    if (filterFuncionario) filteredPlantoes = filteredPlantoes.filter(p => p.funcionarioId == filterFuncionario);
    
    const grid = document.getElementById('calendar-grid');
    let html = '';
    
    // Blank days
    for (let i = 0; i < firstDay; i++) {
        html += `<div class="calendar-day other-month bg-slate-800/30 p-2"></div>`;
    }
    
    // Actual days
    for (let day = 1; day <= daysInMonth; day++) {
        const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const isToday = dateStr === today;
        const isWeekend = new Date(currentYear, currentMonth, day).getDay() === 0 || new Date(currentYear, currentMonth, day).getDay() === 6;
        
        const dayShifts = filteredPlantoes.filter(p => p.data === dateStr);
        
        html += `<div class="calendar-day ${isToday ? 'today' : ''} ${isWeekend ? 'weekend' : ''} bg-slate-800/50 p-2 relative cursor-pointer" onclick="editDay('${dateStr}')">
            <span class="text-sm font-medium ${isToday ? 'text-blue-400' : 'text-gray-400'}">${day}</span>
            <div class="mt-1 space-y-1">`;
        
        dayShifts.slice(0, 3).forEach(s => {
            const f = funcionarios.find(fn => fn.id === s.funcionarioId);
            html += `<div class="shift-badge ${getShiftClass(s.horario)}" title="${f ? f.nome : 'Desconhecido'}">
                ${f ? f.nome.split(' ')[0] : '?'}
            </div>`;
        });
        
        if (dayShifts.length > 3) {
            html += `<div class="text-xs text-gray-500 pl-1">+${dayShifts.length - 3}</div>`;
        }
        
        html += `</div></div>`;
    }
    
    grid.innerHTML = html;
}

function getShiftClass(horario) {
    if (horario.includes('06:00') || horario.includes('08:00')) return 'shift-manha';
    if (horario.includes('18:00')) return 'shift-noite';
    if (horario.includes('24h')) return 'shift-plantao';
    return 'shift-folga';
}

function editDay(dateStr) {
    // Abre modal para adicionar/editar plantão naquele dia
    alert(`Editar dia: ${dateStr}`);
}

// ========================
// 6. RESUMO
// ========================

function renderResumo() {
    // Regiões
    const regiaoCounts = {};
    funcionarios.forEach(f => {
        if (f.regiao) regiaoCounts[f.regiao] = (regiaoCounts[f.regiao] || 0) + 1;
    });
    
    const regiaoContainer = document.getElementById('chart-regioes');
    const maxRegiao = Math.max(...Object.values(regiaoCounts), 1);
    
    regiaoContainer.innerHTML = Object.entries(regiaoCounts).map(([regiao, count]) => {
        const pct = (count / maxRegiao) * 100;
        return `
            <div>
                <div class="flex justify-between text-sm mb-1">
                    <span class="text-gray-300">${regiao}</span>
                    <span class="text-gray-400">${count}</span>
                </div>
                <div class="h-2 bg-slate-700 rounded-full overflow-hidden">
                    <div class="h-full bg-blue-500 rounded-full transition-all duration-500" style="width: ${pct}%"></div>
                </div>
            </div>
        `;
    }).join('') || '<p class="text-gray-500 text-sm">Sem dados de região</p>';
    
    // Horários
    const horarioCounts = {};
    funcionarios.forEach(f => {
        if (f.horario) horarioCounts[f.horario] = (horarioCounts[f.horario] || 0) + 1;
    });
    
    const horarioContainer = document.getElementById('chart-horarios');
    const maxHorario = Math.max(...Object.values(horarioCounts), 1);
    
    horarioContainer.innerHTML = Object.entries(horarioCounts).map(([horario, count]) => {
        const pct = (count / maxHorario) * 100;
        return `
            <div>
                <div class="flex justify-between text-sm mb-1">
                    <span class="text-gray-300">${horario}</span>
                    <span class="text-gray-400">${count}</span>
                </div>
                <div class="h-2 bg-slate-700 rounded-full overflow-hidden">
                    <div class="h-full bg-emerald-500 rounded-full transition-all duration-500" style="width: ${pct}%"></div>
                </div>
            </div>
        `;
    }).join('') || '<p class="text-gray-500 text-sm">Sem dados de horário</p>';
    
    // Tabela de distribuição
    const distribuicaoContainer = document.getElementById('table-distribuicao');
    if (funcionarios.length > 0) {
        let tableHTML = '<table class="w-full text-sm"><thead><tr class="border-b border-slate-700/50"><th class="text-left p-3 font-medium text-gray-400">Funcionário</th><th class="text-left p-3 font-medium text-gray-400">Região</th><th class="text-left p-3 font-medium text-gray-400">Horário</th><th class="text-center p-3 font-medium text-gray-400">Plantões</th></tr></thead><tbody>';
        
        funcionarios.forEach(f => {
            const count = plantoes.filter(p => p.funcionarioId === f.id).length;
            tableHTML += `<tr class="border-b border-slate-700/30 hover:bg-slate-800/30"><td class="p-3 font-medium">${f.nome}</td><td class="p-3 text-gray-400">${f.regiao || '-'}</td><td class="p-3 text-gray-400">${f.horario || '-'}</td><td class="p-3 text-center"><span class="inline-block px-2.5 py-1 rounded-lg text-xs font-medium bg-blue-500/20 text-blue-400">${count}</span></td></tr>`;
        });
        
        tableHTML += '</tbody></table>';
        distribuicaoContainer.innerHTML = tableHTML;
    } else {
        distribuicaoContainer.innerHTML = '<p class="text-gray-500 text-sm text-center py-8">Sem dados de distribuição</p>';
    }
}

// ========================
// 7. MODAIS
// ========================

function openModal(type) {
    document.getElementById(`modal-${type}`).classList.add('active');
    lucide.createIcons();
}

function closeModal(type) {
    document.getElementById(`modal-${type}`).classList.remove('active');
    if (type === 'funcionario') {
        document.getElementById('form-funcionario').reset();
        document.getElementById('edit-id').value = '';
    }
}

function editFuncionario(id) {
    const f = funcionarios.find(fn => fn.id === id);
    if (!f) return;
    
    document.getElementById('edit-id').value = f.id;
    document.getElementById('edit-nome').value = f.nome;
    document.getElementById('edit-regiao').value = f.regiao || '';
    document.getElementById('edit-horario').value = f.horario || '';
    document.getElementById('edit-observacao').value = f.observacao || '';
    
    openModal('funcionario');
}

function deleteFuncionario(id) {
    selectedFuncionarioToDelete = id;
    openModal('confirm');
}

async function confirmDelete() {
    if (!selectedFuncionarioToDelete) return;
    
    try {
        await fetch(`/api/funcionario/${selectedFuncionarioToDelete}`, { method: 'DELETE' });
        funcionarios = funcionarios.filter(f => f.id !== selectedFuncionarioToDelete);
        renderFuncionariosTable();
        closeModal('confirm');
        selectedFuncionarioToDelete = null;
    } catch (error) {
        console.error('Erro ao deletar:', error);
    }
}

async function saveFuncionario(e) {
    e.preventDefault();
    
    const id = document.getElementById('edit-id').value;
    const nome = document.getElementById('edit-nome').value;
    const regiao = document.getElementById('edit-regiao').value;
    const horario = document.getElementById('edit-horario').value;
    const observacao = document.getElementById('edit-observacao').value;
    
    const funcionario = {
        id: id ? parseInt(id) : undefined,
        nome,
        regiao,
        horario,
        observacao
    };
    
    try {
        const res = await fetch('/api/funcionario', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(funcionario)
        });
        
        const data = await res.json();
        
        if (id) {
            const idx = funcionarios.findIndex(f => f.id === parseInt(id));
            if (idx !== -1) funcionarios[idx] = { ...funcionarios[idx], ...funcionario };
        } else {
            const newId = data.funcionarios ? data.funcionarios[data.funcionarios.length - 1].id : Date.now();
            funcionarios.push({ ...funcionario, id: newId });
        }
        
        renderFuncionariosTable();
        closeModal('funcionario');
    } catch (error) {
        console.error('Erro ao salvar:', error);
    }
}

// ========================
// 8. UTILITÁRIOS
// ========================

function updateDateDisplay() {
    const dateElement = document.getElementById('current-date');
    const now = new Date();
    dateElement.textContent = now.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
}

function exportData() {
    const data = {
        funcionarios,
        plantoes,
        exportDate: new Date().toISOString()
    };
    
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `escala-2026-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
}
