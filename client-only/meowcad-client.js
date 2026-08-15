/**
 * MeowCAD Client-Only Application
 * Полностью клиентская версия MeowCAD без серверной зависимости
 * 
 * Функциональность:
 * - Создание и редактирование схем
 * - Создание и редактирование плат
 * - Сохранение в localStorage браузера
 * - Экспорт схем и плат в файлы для скачивания
 * - Импорт проектов из файлов
 */

// Глобальное состояние приложения
const MeowCAD = {
    currentProject: null,
    schematicData: { elements: [], nets: [] },
    boardData: { elements: [], traces: [] },
    selectedElement: null,
    isDirty: false,
    
    // Инициализация приложения
    init: function() {
        this.setupCanvas('schematicCanvas');
        this.setupCanvas('boardCanvas');
        this.loadFromLocalStorage();
        this.updateUI();
        console.log('MeowCAD Client initialized');
    },
    
    // Настройка canvas
    setupCanvas: function(canvasId) {
        const canvas = document.getElementById(canvasId);
        const ctx = canvas.getContext('2d');
        
        // Обработчики событий мыши
        canvas.addEventListener('mousedown', (e) => this.handleMouseDown(e, canvasId));
        canvas.addEventListener('mousemove', (e) => this.handleMouseMove(e, canvasId));
        canvas.addEventListener('mouseup', (e) => this.handleMouseUp(e, canvasId));
        canvas.addEventListener('click', (e) => this.handleClick(e, canvasId));
        
        // Очистка и отрисовка сетки
        this.clearCanvas(canvasId);
        this.drawGrid(canvasId);
    },
    
    // Очистка canvas
    clearCanvas: function(canvasId) {
        const canvas = document.getElementById(canvasId);
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
    },
    
    // Отрисовка сетки
    drawGrid: function(canvasId) {
        const canvas = document.getElementById(canvasId);
        const ctx = canvas.getContext('2d');
        const gridSize = 20;
        
        ctx.strokeStyle = '#e0e0e0';
        ctx.lineWidth = 0.5;
        
        for (let x = 0; x <= canvas.width; x += gridSize) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, canvas.height);
            ctx.stroke();
        }
        
        for (let y = 0; y <= canvas.height; y += gridSize) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(canvas.width, y);
            ctx.stroke();
        }
    },
    
    // Создание нового проекта
    newProject: function() {
        const projectName = prompt('Введите имя проекта:', 'Новый проект');
        if (!projectName) return;
        
        this.currentProject = {
            id: this.generateGUID(),
            name: projectName,
            createdAt: new Date().toISOString()
        };
        
        this.schematicData = {
            elements: [],
            nets: [],
            component_lib: {}
        };
        
        this.boardData = {
            elements: [],
            traces: [],
            equipot: [{ net_name: '', net_number: 0 }],
            units: 'deci-mils',
            net_class: {
                'Default': {
                    name: 'Default',
                    description: 'This is the default net class.',
                    unit: 'deci-thou',
                    track_width: 100,
                    clearance: 100,
                    via_diameter: 472,
                    via_drill_diameter: 250,
                    uvia_diameter: 200,
                    uvia_drill_diameter: 50,
                    net: []
                }
            }
        };
        
        this.isDirty = true;
        this.saveToLocalStorage();
        this.renderSchematic();
        this.renderBoard();
        this.updateUI();
        
        console.log('New project created:', this.currentProject.name);
    },
    
    // Генерация GUID
    generateGUID: function() {
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
            const r = Math.random() * 16 | 0;
            const v = c === 'x' ? r : (r & 0x3 | 0x8);
            return v.toString(16);
        });
    },
    
    // Сохранение в localStorage
    saveToLocalStorage: function() {
        if (!this.currentProject) return;
        
        const projectData = {
            project: this.currentProject,
            schematic: this.schematicData,
            board: this.boardData,
            savedAt: new Date().toISOString()
        };
        
        localStorage.setItem('meowcad_project_' + this.currentProject.id, JSON.stringify(projectData));
        localStorage.setItem('meowcad_current_project', this.currentProject.id);
        
        this.isDirty = false;
        this.showStatus('Проект сохранен в браузере');
    },
    
    // Загрузка из localStorage
    loadFromLocalStorage: function() {
        const currentProjectId = localStorage.getItem('meowcad_current_project');
        if (!currentProjectId) return;
        
        const projectData = localStorage.getItem('meowcad_project_' + currentProjectId);
        if (!projectData) return;
        
        try {
            const data = JSON.parse(projectData);
            this.currentProject = data.project;
            this.schematicData = data.schematic;
            this.boardData = data.board;
            
            this.renderSchematic();
            this.renderBoard();
            this.updateUI();
            
            this.showStatus('Проект загружен из браузера');
        } catch (e) {
            console.error('Error loading project:', e);
        }
    },
    
    // Экспорт схемы в файл
    downloadSchema: function() {
        if (!this.schematicData || this.schematicData.elements.length === 0) {
            alert('Схема пуста! Добавьте элементы перед экспортом.');
            return;
        }
        
        const dataStr = JSON.stringify(this.schematicData, null, 2);
        const blob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = (this.currentProject ? this.currentProject.name + '_' : '') + 'schematic.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        this.showStatus('Схема экспортирована в файл');
    },
    
    // Экспорт платы в файл
    downloadBoard: function() {
        if (!this.boardData || this.boardData.elements.length === 0) {
            alert('Плата пуста! Добавьте элементы перед экспортом.');
            return;
        }
        
        const dataStr = JSON.stringify(this.boardData, null, 2);
        const blob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = (this.currentProject ? this.currentProject.name + '_' : '') + 'board.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        this.showStatus('Плата экспортирована в файл');
    },
    
    // Импорт файла
    uploadFile: function() {
        document.getElementById('fileInput').click();
    },
    
    handleFileUpload: function(event) {
        const file = event.target.files[0];
        if (!file) return;
        
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const data = JSON.parse(e.target.result);
                
                // Определяем тип файла по структуре данных
                if (data.elements !== undefined && data.nets !== undefined) {
                    // Это схема
                    this.schematicData = data;
                    this.renderSchematic();
                    this.showStatus('Схема импортирована успешно');
                } else if (data.elements !== undefined && data.traces !== undefined) {
                    // Это плата
                    this.boardData = data;
                    this.renderBoard();
                    this.showStatus('Плата импортирована успешно');
                } else {
                    alert('Неверный формат файла');
                }
            } catch (err) {
                alert('Ошибка при чтении файла: ' + err.message);
            }
        };
        reader.readAsText(file);
        
        // Сбрасываем input для возможности повторной загрузки того же файла
        event.target.value = '';
    },
    
    // Добавление компонента
    addComponent: function(type) {
        const element = {
            id: this.generateGUID(),
            type: type,
            name: type.toUpperCase() + '_' + (this.schematicData.elements.length + 1),
            value: this.getDefaultValue(type),
            x: 100 + Math.random() * 200,
            y: 100 + Math.random() * 200,
            rotation: 0,
            properties: {}
        };
        
        this.schematicData.elements.push(element);
        
        // Добавляем соответствующий элемент на плату
        const boardElement = {
            id: element.id,
            type: type,
            name: element.name,
            x: 100 + Math.random() * 200,
            y: 100 + Math.random() * 200,
            rotation: 0,
            footprint: this.getFootprint(type)
        };
        
        this.boardData.elements.push(boardElement);
        
        this.isDirty = true;
        this.renderSchematic();
        this.renderBoard();
        this.updateUI();
        
        this.showStatus('Добавлен компонент: ' + element.name);
    },
    
    getDefaultValue: function(type) {
        const defaults = {
            resistor: '10k',
            capacitor: '100nF',
            led: 'RED',
            ic: 'DIP8',
            transistor: 'NPN'
        };
        return defaults[type] || 'unknown';
    },
    
    getFootprint: function(type) {
        const footprints = {
            resistor: 'R_0805',
            capacitor: 'C_0805',
            led: 'LED_0805',
            ic: 'DIP8',
            transistor: 'SOT23'
        };
        return footprints[type] || 'UNKNOWN';
    },
    
    // Отрисовка схемы
    renderSchematic: function() {
        this.clearCanvas('schematicCanvas');
        this.drawGrid('schematicCanvas');
        
        const canvas = document.getElementById('schematicCanvas');
        const ctx = canvas.getContext('2d');
        
        // Рисуем элементы
        this.schematicData.elements.forEach(el => {
            this.drawSchematicElement(ctx, el);
        });
        
        // Рисуем связи
        if (this.schematicData.nets) {
            this.schematicData.nets.forEach(net => {
                this.drawNet(ctx, net);
            });
        }
        
        // Обновляем статус
        const statusEl = document.getElementById('schematicStatus');
        statusEl.textContent = `Режим: просмотр | Элементов: ${this.schematicData.elements.length}`;
    },
    
    // Отрисовка элемента схемы
    drawSchematicElement: function(ctx, el) {
        ctx.save();
        ctx.translate(el.x, el.y);
        ctx.rotate(el.rotation * Math.PI / 180);
        
        // Рамка элемента
        ctx.strokeStyle = '#333';
        ctx.lineWidth = 2;
        ctx.fillStyle = '#fff';
        
        switch(el.type) {
            case 'resistor':
                this.drawResistor(ctx);
                break;
            case 'capacitor':
                this.drawCapacitor(ctx);
                break;
            case 'led':
                this.drawLED(ctx);
                break;
            case 'ic':
                this.drawIC(ctx);
                break;
            case 'transistor':
                this.drawTransistor(ctx);
                break;
            default:
                ctx.strokeRect(-20, -20, 40, 40);
        }
        
        // Подпись
        ctx.fillStyle = '#000';
        ctx.font = '12px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(el.name, 0, -30);
        ctx.fillText(el.value, 0, 35);
        
        // Выделение если выбран
        if (this.selectedElement && this.selectedElement.id === el.id) {
            ctx.strokeStyle = '#007bff';
            ctx.lineWidth = 3;
            ctx.strokeRect(-25, -25, 50, 50);
        }
        
        ctx.restore();
    },
    
    drawResistor: function(ctx) {
        ctx.beginPath();
        ctx.moveTo(-20, 0);
        ctx.lineTo(-15, 0);
        ctx.lineTo(-10, -10);
        ctx.lineTo(-5, 10);
        ctx.lineTo(0, -10);
        ctx.lineTo(5, 10);
        ctx.lineTo(10, -10);
        ctx.lineTo(15, 0);
        ctx.lineTo(20, 0);
        ctx.stroke();
    },
    
    drawCapacitor: function(ctx) {
        ctx.beginPath();
        ctx.moveTo(-20, 0);
        ctx.lineTo(-5, 0);
        ctx.moveTo(5, 0);
        ctx.lineTo(20, 0);
        ctx.moveTo(-5, -15);
        ctx.lineTo(-5, 15);
        ctx.moveTo(5, -15);
        ctx.lineTo(5, 15);
        ctx.stroke();
    },
    
    drawLED: function(ctx) {
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.stroke();
        // Стрелки света
        ctx.beginPath();
        ctx.moveTo(10, -10);
        ctx.lineTo(20, -20);
        ctx.moveTo(12, -8);
        ctx.lineTo(18, -14);
        ctx.moveTo(10, 10);
        ctx.lineTo(20, 20);
        ctx.moveTo(12, 8);
        ctx.lineTo(18, 14);
        ctx.stroke();
    },
    
    drawIC: function(ctx) {
        ctx.fillStyle = '#333';
        ctx.fillRect(-20, -30, 40, 60);
        // Выводы
        for (let i = -20; i <= 20; i += 10) {
            ctx.beginPath();
            ctx.moveTo(-20, i);
            ctx.lineTo(-30, i);
            ctx.moveTo(20, i);
            ctx.lineTo(30, i);
            ctx.stroke();
        }
    },
    
    drawTransistor: function(ctx) {
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.stroke();
        // База, коллектор, эмиттер
        ctx.beginPath();
        ctx.moveTo(-15, 0);
        ctx.lineTo(-5, 0);
        ctx.moveTo(5, -10);
        ctx.lineTo(5, 10);
        ctx.moveTo(5, -5);
        ctx.lineTo(15, -15);
        ctx.moveTo(5, 5);
        ctx.lineTo(15, 15);
        ctx.stroke();
    },
    
    drawNet: function(ctx, net) {
        if (!net.points || net.points.length < 2) return;
        
        ctx.strokeStyle = '#0066cc';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(net.points[0].x, net.points[0].y);
        
        for (let i = 1; i < net.points.length; i++) {
            ctx.lineTo(net.points[i].x, net.points[i].y);
        }
        
        ctx.stroke();
    },
    
    // Отрисовка платы
    renderBoard: function() {
        this.clearCanvas('boardCanvas');
        this.drawGrid('boardCanvas');
        
        const canvas = document.getElementById('boardCanvas');
        const ctx = canvas.getContext('2d');
        
        // Рисуем элементы
        this.boardData.elements.forEach(el => {
            this.drawBoardElement(ctx, el);
        });
        
        // Рисуем дорожки
        if (this.boardData.traces) {
            this.boardData.traces.forEach(trace => {
                this.drawTrace(ctx, trace);
            });
        }
        
        // Обновляем статус
        const statusEl = document.getElementById('boardStatus');
        statusEl.textContent = `Режим: просмотр | Элементов: ${this.boardData.elements.length}`;
    },
    
    // Отрисовка элемента платы
    drawBoardElement: function(ctx, el) {
        ctx.save();
        ctx.translate(el.x, el.y);
        ctx.rotate(el.rotation * Math.PI / 180);
        
        // Корпус компонента
        ctx.strokeStyle = '#006600';
        ctx.lineWidth = 2;
        ctx.fillStyle = '#003300';
        
        switch(el.type) {
            case 'resistor':
                ctx.fillRect(-10, -5, 20, 10);
                break;
            case 'capacitor':
                ctx.fillRect(-8, -8, 16, 16);
                break;
            case 'led':
                ctx.beginPath();
                ctx.arc(0, 0, 10, 0, Math.PI * 2);
                ctx.fill();
                break;
            case 'ic':
                ctx.fillRect(-25, -15, 50, 30);
                break;
            case 'transistor':
                ctx.beginPath();
                ctx.moveTo(0, -12);
                ctx.lineTo(10, 10);
                ctx.lineTo(-10, 10);
                ctx.closePath();
                ctx.fill();
                break;
            default:
                ctx.fillRect(-10, -10, 20, 20);
        }
        
        // Подпись
        ctx.fillStyle = '#fff';
        ctx.font = '10px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(el.name, 0, -15);
        
        // Контактные площадки
        ctx.fillStyle = '#silver';
        ctx.strokeStyle = '#999';
        ctx.lineWidth = 1;
        
        // Простая логика размещения площадок
        const pads = this.getPadPositions(el.type);
        pads.forEach(pad => {
            ctx.beginPath();
            ctx.arc(pad.x, pad.y, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        });
        
        ctx.restore();
    },
    
    getPadPositions: function(type) {
        const pads = {
            resistor: [{x: -10, y: 0}, {x: 10, y: 0}],
            capacitor: [{x: -8, y: 0}, {x: 8, y: 0}],
            led: [{x: -5, y: 0}, {x: 5, y: 0}],
            ic: [
                {x: -20, y: -10}, {x: -20, y: 0}, {x: -20, y: 10},
                {x: 20, y: -10}, {x: 20, y: 0}, {x: 20, y: 10}
            ],
            transistor: [{x: -8, y: 8}, {x: 0, y: 8}, {x: 8, y: 8}]
        };
        return pads[type] || [{x: -5, y: 0}, {x: 5, y: 0}];
    },
    
    drawTrace: function(ctx, trace) {
        if (!trace.points || trace.points.length < 2) return;
        
        ctx.strokeStyle = '#ff6600';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(trace.points[0].x, trace.points[0].y);
        
        for (let i = 1; i < trace.points.length; i++) {
            ctx.lineTo(trace.points[i].x, trace.points[i].y);
        }
        
        ctx.stroke();
    },
    
    // Обработчики событий мыши
    handleMouseDown: function(e, canvasId) {
        const rect = e.target.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        
        // Поиск выбранного элемента
        if (canvasId === 'schematicCanvas') {
            this.selectedElement = this.findElementAtPosition(this.schematicData.elements, x, y);
        } else {
            this.selectedElement = this.findElementAtPosition(this.boardData.elements, x, y);
        }
        
        if (this.selectedElement) {
            this.updatePropertiesPanel();
            if (canvasId === 'schematicCanvas') {
                this.renderSchematic();
            } else {
                this.renderBoard();
            }
        }
    },
    
    handleMouseMove: function(e, canvasId) {
        // Можно добавить перетаскивание элементов
    },
    
    handleMouseUp: function(e, canvasId) {
        // Завершение перетаскивания
    },
    
    handleClick: function(e, canvasId) {
        // Обработка клика
    },
    
    findElementAtPosition: function(elements, x, y) {
        for (let el of elements) {
            const dx = Math.abs(el.x - x);
            const dy = Math.abs(el.y - y);
            if (dx < 30 && dy < 30) {
                return el;
            }
        }
        return null;
    },
    
    // Обновление панели свойств
    updatePropertiesPanel: function() {
        if (!this.selectedElement) return;
        
        document.getElementById('propName').value = this.selectedElement.name || '';
        document.getElementById('propValue').value = this.selectedElement.value || '';
        document.getElementById('propX').value = Math.round(this.selectedElement.x);
        document.getElementById('propY').value = Math.round(this.selectedElement.y);
        
        // Обновление информации об элементе
        const infoDiv = document.getElementById('elementInfo');
        infoDiv.innerHTML = `
            <strong>${this.selectedElement.name}</strong><br>
            Тип: ${this.selectedElement.type}<br>
            Значение: ${this.selectedElement.value || 'N/A'}
        `;
    },
    
    // Обновление свойств элемента
    updateProperties: function() {
        if (!this.selectedElement) return;
        
        this.selectedElement.name = document.getElementById('propName').value;
        this.selectedElement.value = document.getElementById('propValue').value;
        this.selectedElement.x = parseInt(document.getElementById('propX').value);
        this.selectedElement.y = parseInt(document.getElementById('propY').value);
        
        this.isDirty = true;
        this.renderSchematic();
        this.renderBoard();
        this.updateUI();
        
        this.showStatus('Свойства обновлены');
    },
    
    // Удаление выбранного элемента
    deleteSelected: function() {
        if (!this.selectedElement) return;
        
        if (!confirm('Удалить выбранный элемент?')) return;
        
        // Удаляем из схемы
        const schIndex = this.schematicData.elements.findIndex(e => e.id === this.selectedElement.id);
        if (schIndex >= 0) {
            this.schematicData.elements.splice(schIndex, 1);
        }
        
        // Удаляем из платы
        const brdIndex = this.boardData.elements.findIndex(e => e.id === this.selectedElement.id);
        if (brdIndex >= 0) {
            this.boardData.elements.splice(brdIndex, 1);
        }
        
        this.selectedElement = null;
        this.isDirty = true;
        this.renderSchematic();
        this.renderBoard();
        this.updateUI();
        
        this.showStatus('Элемент удален');
    },
    
    // Обновление UI
    updateUI: function() {
        if (this.currentProject) {
            document.getElementById('projectNameDisplay').textContent = this.currentProject.name;
        } else {
            document.getElementById('projectNameDisplay').textContent = 'Нет проекта';
        }
        
        // Обновление списка сетей
        const netList = document.getElementById('netList');
        if (this.schematicData.nets && this.schematicData.nets.length > 0) {
            netList.innerHTML = '<ul class="list-unstyled">';
            this.schematicData.nets.forEach((net, i) => {
                netList.innerHTML += `<li><small>${net.name || 'Net ' + i}</small></li>`;
            });
            netList.innerHTML += '</ul>';
        } else {
            netList.innerHTML = '<small class="text-muted">Нет сетей</small>';
        }
    },
    
    // Показ статуса
    showStatus: function(message) {
        console.log('[STATUS]', message);
        // Можно добавить отображение в status bar
    }
};

// Глобальные функции для кнопок toolbar
function newProject() {
    MeowCAD.newProject();
}

function saveToLocal() {
    MeowCAD.saveToLocalStorage();
}

function loadFromLocal() {
    MeowCAD.loadFromLocalStorage();
}

function downloadSchema() {
    MeowCAD.downloadSchema();
}

function downloadBoard() {
    MeowCAD.downloadBoard();
}

function uploadFile() {
    MeowCAD.uploadFile();
}

function handleFileUpload(event) {
    MeowCAD.handleFileUpload(event);
}

function addComponent(type) {
    MeowCAD.addComponent(type);
}

function updateProperties() {
    MeowCAD.updateProperties();
}

function deleteSelected() {
    MeowCAD.deleteSelected();
}

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', function() {
    MeowCAD.init();
});
