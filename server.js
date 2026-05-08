const express = require('express');
const XLSX = require('xlsx');
const path = require('path');
const fs = require('fs');
const bodyParser = require('body-parser');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 8080;

// Caminho fixo do arquivo Excel original no diretório superior
const EXCEL_PATH = process.env.EXCEL_PATH || path.join(__dirname, 'data', 'ESCALA.xlsx');

// Caminho para salvar os dados editados (JSON)
const DATA_JSON_PATH = path.join(__dirname, 'dados_escala.json');

// Middlewares
app.use(cors());
app.use(bodyParser.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// ========================
// 1. FUNÇÕES UTILITÁRIAS
// ========================

function excelDateToJSDate(serial) {
    const excelBaseDate = new Date(Date.UTC(1899, 11, 30));
    const date = new Date(excelBaseDate.getTime() + serial * 24 * 60 * 60 * 1000);
    return date;
}

function formatDateYYYYMMDD(date) {
    const d = new Date(date);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

// ========================
// 2. EXTRAÇÃO DO EXCEL
// ========================

function extrairDadosExcel() {
    const workbook = XLSX.readFile(EXCEL_PATH);
    const sheetName = 'ESCALA';
    
    if (!workbook.Sheets[sheetName]) {
        throw new Error(`Aba '${sheetName}' não encontrada no arquivo Excel.`);
    }
    
    const worksheet = workbook.Sheets[sheetName];
    const rawData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
    
    let registros = [];

    if (rawData.length > 0) {
        let headerRowIndex = -1;
        
        // Tenta encontrar a linha com o cabeçalho "Nome" ou similar
        for (let i = 0; i < Math.min(rawData.length, 20); i++) {
            const firstCell = rawData[i][0] ? rawData[i][0].toString().toUpperCase() : '';
            if (firstCell.includes('NOME') || firstCell.includes('TÉCNICO') || firstCell.includes('TECNICO')) {
                headerRowIndex = i;
                break;
            }
        }
        
        // Se não encontrou, assume que a primeira linha é o cabeçalho
        if (headerRowIndex === -1) headerRowIndex = 0;
        
        for (let i = headerRowIndex + 1; i < rawData.length; i++) {
            const row = rawData[i];
            if (!row || row.length === 0) continue;
            
            const nome = row[0];
            if (!nome || (typeof nome === 'string' && nome.trim() === '')) continue;
            if (typeof nome === 'string' && (nome.toUpperCase().includes('TOTAL') || nome.toUpperCase().includes('NOTA'))) continue;
            
            const regiao = row[1] || '';
            const horario = row[2] || '';
            const observacao = row[3] || '';
            
            registros.push({
                id: i,
                nome: nome.toString().trim(),
                regiao: regiao.toString().trim(),
                horario: horario.toString().trim(),
                observacao: observacao.toString().trim(),
                raw_row: row
            });
        }
    }
    
    // Mapeia os registros para o formato limpo
    const funcionarios = registros.map(f => ({
        id: f.id,
        nome: f.nome,
        regiao: f.regiao,
        horario: f.horario,
        observacao: f.observacao
    }));
    
    return {
        sheetName,
        totalFuncionarios: funcionarios.length,
        funcionarios: funcionarios,
        rawData: rawData.slice(0, 800) // Para propósitos de debug
    };
}

// ========================
// 3. ROTAS DA API
// ========================

// Dados da escala (do Excel)
app.get('/api/escala', (req, res) => {
    try {
        const dados = extrairDadosExcel();
        res.json(dados);
    } catch (error) {
        console.error('Erro na API escala:', error.message);
        res.status(500).json({ error: error.message });
    }
});

// Dados JSON editável
app.get('/api/dados', (req, res) => {
    try {
        if (fs.existsSync(DATA_JSON_PATH)) {
            const data = fs.readFileSync(DATA_JSON_PATH, 'utf8');
            res.json(JSON.parse(data));
        } else {
            const dados = extrairDadosExcel();
            const jsonData = {
                funcionarios: dados.funcionarios,
                plantoes: [],
                ferias: [],
                eventos: []
            };
            fs.writeFileSync(DATA_JSON_PATH, JSON.stringify(jsonData, null, 2));
            res.json(jsonData);
        }
    } catch (error) {
        console.error('Erro na API dados:', error.message);
        res.status(500).json({ error: error.message });
    }
});

// Salvar dados editados
app.post('/api/dados', (req, res) => {
    try {
        const dados = req.body;
        fs.writeFileSync(DATA_JSON_PATH, JSON.stringify(dados, null, 2));
        res.json({ success: true });
    } catch (error) {
        console.error('Erro ao salvar dados:', error.message);
        res.status(500).json({ error: error.message });
    }
});

// Adicionar/editar funcionário
app.post('/api/funcionario', (req, res) => {
    try {
        let dados = {};
        if (fs.existsSync(DATA_JSON_PATH)) {
            const data = fs.readFileSync(DATA_JSON_PATH, 'utf8');
            dados = JSON.parse(data);
        } else {
            dados = { funcionarios: [], plantoes: [], ferias: [], eventos: [] };
        }
        
        const novoFuncionario = req.body;
        
        if (novoFuncionario.id) {
            const index = dados.funcionarios.findIndex(f => f.id === novoFuncionario.id);
            if (index !== -1) {
                dados.funcionarios[index] = { ...dados.funcionarios[index], ...novoFuncionario };
            }
        } else {
            const maxId = dados.funcionarios.length > 0 ? Math.max(...dados.funcionarios.map(f => f.id || 0)) : 0;
            novoFuncionario.id = maxId + 1;
            dados.funcionarios.push(novoFuncionario);
        }
        
        fs.writeFileSync(DATA_JSON_PATH, JSON.stringify(dados, null, 2));
        res.json({ success: true, funcionarios: dados.funcionarios });
    } catch (error) {
        console.error('Erro ao salvar funcionário:', error.message);
        res.status(500).json({ error: error.message });
    }
});

// Remover funcionário
app.delete('/api/funcionario/:id', (req, res) => {
    try {
        let dados = {};
        if (fs.existsSync(DATA_JSON_PATH)) {
            const data = fs.readFileSync(DATA_JSON_PATH, 'utf8');
            dados = JSON.parse(data);
        }
        
        const id = parseInt(req.params.id);
        dados.funcionarios = dados.funcionarios.filter(f => f.id !== id);
        
        fs.writeFileSync(DATA_JSON_PATH, JSON.stringify(dados, null, 2));
        res.json({ success: true, funcionarios: dados.funcionarios });
    } catch (error) {
        console.error('Erro ao deletar funcionário:', error.message);
        res.status(500).json({ error: error.message });
    }
});

// ========================
// 4. INICIAR SERVIDOR
// ========================

const HOST = '0.0.0.0';
app.listen(PORT, HOST, () => {
  console.log(`🚀 Servidor rodando em http://localhost:${PORT}`);
  console.log(`📊 Carregando dados de: ${EXCEL_PATH}`);
});
