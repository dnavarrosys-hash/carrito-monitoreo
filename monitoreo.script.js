// --- CONFIGURACIÓN DE API ---
// Tu controller usa un Blueprint, así que añadimos /api
const API_URL = "http://54.88.143.116:5500/api"; 
const SOCKET_IO_URL = "http://54.88.143.116:5500"; 
const DISPOSITIVO_ID = 1; 

// --- TABLAS DE MAPEO ---
// Necesarias para el PUSH de 'inicio_maniobra' (el fallback)
// y para el FETCH de 'ultimo_obstaculo' si el SP no devuelve texto.
const tablaObstaculos = {
    1: "Adelante", 2: "Adelante-Izquierda", 3: "Adelante-Derecha",
    4: "Adelante-Izquierda-Derecha", 5: "Retrocede",
};

// Ejecutar cuando el contenido del DOM esté cargado
document.addEventListener('DOMContentLoaded', () => {

    // --- REFERENCIAS A ELEMENTOS DEL DOM ---
    const statusMovimiento = document.getElementById('status-movimiento');
    const statusObstaculo = document.getElementById('status-obstaculo');
    
    const listaSecuencias = document.getElementById('lista-secuencias');
    const listaMovimientos = document.getElementById('lista-movimientos');
    const listaObstaculos = document.getElementById('lista-obstaculos');

    // --- FUNCIÓN GENÉRICA PARA POBLAR LISTAS ---
    /**
     * Llena una lista (UL) con datos de un array de objetos.
     * @param {HTMLElement} listElement - El elemento <ul> a llenar.
     * @param {Array<Object>} data - El array de objetos.
     * @param {string} primaryKey - La clave principal (ej. "status_texto")
     * @param {string} [fallbackKey=null] - Clave alternativa (ej. "descripcion")
     * @param {string} [emptyText='No hay datos'] - Texto si no hay datos.
     */
    function populateList(listElement, data, primaryKey, fallbackKey = null, emptyText = 'No hay datos') {
        if (!listElement) return;
        listElement.innerHTML = ''; 

        if (!data || data.length === 0) {
            const li = document.createElement('li');
            li.textContent = emptyText;
            li.classList.add('loading-placeholder');
            listElement.appendChild(li);
            return;
        }

        data.forEach(item => {
            const li = document.createElement('li');
            // Intenta con la clave primaria, si no, usa la alternativa
            const texto = item[primaryKey] || item[fallbackKey] || 'Dato inválido';
            li.textContent = texto;
            listElement.appendChild(li);
        });
    }

    /**
     * Añade un item en tiempo real a una lista (desde WebSocket)
     * @param {HTMLElement} listElement - El elemento <ul>
     * @param {string} text - El texto a añadir
     */
    function addRealTimeItem(listElement, text) {
        // Quitar "Cargando..." o "No hay datos" si es el primer item
        const placeholder = listElement.querySelector('.loading-placeholder');
        if (placeholder) placeholder.remove();

        const li = document.createElement('li');
        li.textContent = text;
        
        // Añadir al inicio de la lista
        listElement.prepend(li); 

        // Limitar la lista a 10 items para que no crezca indefinidamente
        while (listElement.children.length > 10) {
            listElement.removeChild(listElement.lastChild);
        }
    }
    
    // --- FUNCIONES DE FETCH (Solo para carga inicial) ---

    // 1.2. Obtener Último Estatus Movimiento
    async function fetchUltimoMovimiento() {
        try {
            const response = await fetch(`${API_URL}/movimiento/ultimo/${DISPOSITIVO_ID}`);
            if (!response.ok) throw new Error(`Error ${response.status}`);
            const data = await response.json();
            // Robusto: Acepta 'status_texto' o 'descripcion'
            const textoMovimiento = data.status_texto || data.descripcion || 'Sin datos';
            statusMovimiento.textContent = textoMovimiento;
        } catch (error) {
            console.error("Error fetchUltimoMovimiento:", error);
            statusMovimiento.textContent = 'Error';
        }
    }

    // 3.2. Obtener Último Estatus Obstáculo
    async function fetchUltimoObstaculo() {
        try {
            const response = await fetch(`${API_URL}/obstaculo/ultimo/${DISPOSITIVO_ID}`);
            if (!response.ok) throw new Error(`Error ${response.status}`);
            const data = await response.json();
            // Robusto: Acepta 'status_texto' o traduce la 'status_clave'
            const textoObstaculo = data.status_texto || tablaObstaculos[data.status_clave] || 'Sin datos';
            statusObstaculo.textContent = textoObstaculo;
        } catch (error) {
            console.error("Error fetchUltimoObstaculo:", error);
            statusObstaculo.textContent = 'Error';
        }
    }

    // 2.2. Obtener Historial de Secuencias
    async function fetchHistorialSecuencias() {
        try {
            const response = await fetch(`${API_URL}/secuencia/historial/${DISPOSITIVO_ID}`);
            if (!response.ok) throw new Error(`Error ${response.status}`);
            const data = await response.json();
            // La API devuelve 'nombre_secuencia'
            populateList(listaSecuencias, data, 'nombre_secuencia', null, 'No hay secuencias');
        } catch (error) {
            console.error("Error fetchHistorialSecuencias:", error);
            populateList(listaSecuencias, [], 'nombre_secuencia', null, 'Error al cargar');
        }
    }

    // 1.3. Obtener Historial de Movimientos (para "Dato inválido")
    async function fetchHistorialMovimientos() {
        try {
            const response = await fetch(`${API_URL}/movimiento/historial/${DISPOSITIVO_ID}`);
            if (!response.ok) throw new Error(`Error ${response.status}`);
            const data = await response.json();
            // Robusto: Acepta 'status_texto' o 'descripcion'
            populateList(listaMovimientos, data, 'status_texto', 'descripcion', 'No hay movimientos');
        } catch (error) {
            console.error("Error fetchHistorialMovimientos:", error);
            populateList(listaMovimientos, [], 'status_texto', 'descripcion', 'Error al cargar');
        }
    }

    // 3.3. Obtener Historial de Obstáculos
    async function fetchHistorialObstaculos() {
        try {
            const response = await fetch(`${API_URL}/obstaculo/historial/${DISPOSITIVO_ID}`);
            if (!response.ok) throw new Error(`Error ${response.status}`);
            const data = await response.json();
            // Robusto: Acepta 'status_texto' o traduce 'status_clave'
            // (Aunque tu SP de historial ya debe devolver el texto)
            data.forEach(item => {
                if (!item.status_texto && item.status_clave) {
                    item.status_texto = tablaObstaculos[item.status_clave] || "Obstáculo desconocido";
                }
            });
            populateList(listaObstaculos, data, 'status_texto', null, 'No hay obstáculos');
        } catch (error) {
            console.error("Error fetchHistorialObstaculos:", error);
            populateList(listaObstaculos, [], 'status_texto', null, 'Error al cargar');
        }
    }
    
    // --- LÓGICA DE SOCKET.IO (PUSH) ---
    
    function connectSocketIO() {
        console.log("Intentando conectar a Socket.IO en:", SOCKET_IO_URL);
        const socket = io(SOCKET_IO_URL, {});

        socket.on('connect', () => console.log("¡Conectado a Socket.IO! ID:", socket.id));
        socket.on('disconnect', (reason) => console.warn("Desconectado de Socket.IO:", reason));
        socket.on('connect_error', (error) => console.error("Error de conexión Socket.IO:", error.message));

        // --- Escuchamos TUS eventos PUSH ---

        // Evento: 'nuevo_movimiento'
        // Lo emite: enviar_movimiento() Y liberar_obstaculo() (por cada paso)
        socket.on('nuevo_movimiento', (data) => {
            console.log("PUSH 'nuevo_movimiento':", data);
            const textoMovimiento = data.status_texto || data.descripcion; // Ser robustos
            if (data && textoMovimiento) {
                statusMovimiento.textContent = textoMovimiento;
                addRealTimeItem(listaMovimientos, textoMovimiento);
            }
        });

        // Evento: 'paso_secuencia'
        // Lo emite: repetir_secuencia_paso()
        socket.on('paso_secuencia', (data) => {
            console.log("PUSH 'paso_secuencia':", data);
            const textoMovimiento = data.descripcion || data.status_texto; // Ser robustos
            if (data && textoMovimiento) {
                statusMovimiento.textContent = textoMovimiento;
                addRealTimeItem(listaMovimientos, textoMovimiento);
            }
        });

        // Evento: 'nuevo_obstaculo'
        // Lo emite: agregar_obstaculo()
        socket.on('nuevo_obstaculo', (data) => {
            console.log("PUSH 'nuevo_obstaculo':", data);
            // Tu controller.py ahora envía 'status_texto'
            if (data && data.status_texto) {
                statusObstaculo.textContent = data.status_texto;
                addRealTimeItem(listaObstaculos, data.status_texto);
            }
        });
        
        // Evento: 'nueva_secuencia'
        // Lo emite: crear_secuencia()
        socket.on('nueva_secuencia', (data) => {
            console.log("PUSH 'nueva_secuencia':", data);
            if (data && data.nombre_secuencia) {
                addRealTimeItem(listaSecuencias, data.nombre_secuencia);
            }
        });

        // Evento: 'inicio_maniobra' (FALLBACK)
        // Lo emite: liberar_obstaculo() (solo si el SP NO devuelve una lista)
        socket.on('inicio_maniobra', (data) => {
            console.log("PUSH 'inicio_maniobra' (Fallback):", data);
            // Tu controller.py envía 'status_texto' en este fallback
            if (data && data.status_texto) {
                statusObstaculo.textContent = data.status_texto;
                addRealTimeItem(listaObstaculos, data.status_texto);
            }
        });
    }

    // --- EJECUTAR AL INICIAR ---
    
    // 1. Cargar el estado inicial de la app
    fetchUltimoMovimiento();
    fetchUltimoObstaculo();
    fetchHistorialSecuencias();
    fetchHistorialMovimientos();
    fetchHistorialObstaculos();
    
    // 2. Iniciar la conexión Socket.IO para actualizaciones en tiempo real
    connectSocketIO();
});
