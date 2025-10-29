// --- CONFIGURACIÓN DE API ---
const API_URL = "http://54.88.143.116:5500/api"; // Tu controller usa un Blueprint en /api
const SOCKET_IO_URL = "http://54.88.143.116:5500"; 
const DISPOSITIVO_ID = 1; 

// --- TABLAS DE MAPEO ---
// (Para traducir la clave de 'nuevo_obstaculo' ya que el PUSH no trae el texto)
const tablaObstaculos = {
    1: "Adelante",
    2: "Adelante-Izquierda",
    3: "Adelante-Derecha",
    4: "Adelante-Izquierda-Derecha",
    5: "Retrocede",
};

// Ejecutar cuando el contenido del DOM esté cargado
document.addEventListener('DOMContentLoaded', () => {

    // --- REFERENCIAS A ELEMENTOS DEL DOM ---
    const statusMovimiento = document.getElementById('status-movimiento');
    const statusObstaculo = document.getElementById('status-obstaculo');
    
    const listaSecuencias = document.getElementById('lista-secuencias');
    const listaMovimientos = document.getElementById('lista-movimientos');
    const listaObstaculos = document.getElementById('lista-obstaculos');

    // --- FUNCIÓN GENÉRICA PARA POBLAR LISTAS (Fetch inicial) ---
    function populateList(listElement, data, propertyKey, emptyText = 'No hay datos') {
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
            // Tu controller.py usa nombres de columna de la BD, ej: nombre_secuencia
            li.textContent = item[propertyKey] || 'Dato inválido';
            listElement.appendChild(li);
        });
    }

    /**
     * Añade un item en tiempo real a una lista (desde WebSocket)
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
            // Asumo que tu SP devuelve 'status_texto' o 'descripcion'
            statusMovimiento.textContent = data.status_texto || data.descripcion || 'Sin datos';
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
            // Asumo que tu SP devuelve 'status_texto'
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
            // Tu SP devuelve 'nombre_secuencia'
            populateList(listaSecuencias, data, 'nombre_secuencia', 'No hay secuencias');
        } catch (error) {
            console.error("Error fetchHistorialSecuencias:", error);
            populateList(listaSecuencias, [], 'nombre_secuencia', 'Error al cargar');
        }
    }

    // 1.3. Obtener Historial de Movimientos
    async function fetchHistorialMovimientos() {
        try {
            const response = await fetch(`${API_URL}/movimiento/historial/${DISPOSITIVO_ID}`);
            if (!response.ok) throw new Error(`Error ${response.status}`);
            const data = await response.json();
            // Asumo 'status_texto' o 'descripcion'
            // --- ¡AQUÍ ESTÁ LA CORRECCIÓN! ---
            // Cambiamos 'descripcion' por 'status_texto' para que coincida con tu API
            populateList(listaMovimientos, data, 'status_texto', 'No hay movimientos');
        } catch (error) {
            console.error("Error fetchHistorialMovimientos:", error);
            populateList(listaMovimientos, [], 'status_texto', 'Error al cargar');
        }
    }

    // 3.3. Obtener Historial de Obstáculos
    async function fetchHistorialObstaculos() {
        try {
            const response = await fetch(`${API_URL}/obstaculo/historial/${DISPOSITIVO_ID}`);
            if (!response.ok) throw new Error(`Error ${response.status}`);
            const data = await response.json();
            // Asumo 'status_texto'
            populateList(listaObstaculos, data, 'status_texto', 'No hay obstáculos');
        } catch (error) {
            console.error("Error fetchHistorialObstaculos:", error);
            populateList(listaObstaculos, [], 'status_texto', 'Error al cargar');
        }
    }
    
    // --- LÓGICA DE SOCKET.IO (PUSH) ---
    
    function connectSocketIO() {
        console.log("Intentando conectar a Socket.IO en:", SOCKET_IO_URL);
        const socket = io(SOCKET_IO_URL, {});

        socket.on('connect', () => {
            console.log("¡Conectado a Socket.IO! ID:", socket.id);
        });

        socket.on('disconnect', (reason) => {
            console.warn("Desconectado de Socket.IO:", reason);
        });

        socket.on('connect_error', (error) => {
            console.error("Error de conexión Socket.IO:", error.message);
        });

        // --- Escuchamos TUS eventos PUSH ---

        // Evento: 'nuevo_movimiento' (de enviar_movimiento)
        socket.on('nuevo_movimiento', (data) => {
            console.log("PUSH 'nuevo_movimiento':", data);
            if (data && data.status_texto) {
                statusMovimiento.textContent = data.status_texto;
                addRealTimeItem(listaMovimientos, data.status_texto);
            }
        });

        // Evento: 'paso_secuencia' (de repetir_secuencia_paso)
        // Esto resuelve tu Problema 2: se verán los pasos de la secuencia en la lista
        socket.on('paso_secuencia', (data) => {
            console.log("PUSH 'paso_secuencia':", data);
            if (data && data.descripcion) {
                statusMovimiento.textContent = data.descripcion;
                addRealTimeItem(listaMovimientos, data.descripcion);
            }
        });

        // Evento: 'nuevo_obstaculo' (de agregar_obstaculo)
        socket.on('nuevo_obstaculo', (data) => {
            // --- ¡AQUÍ ESTÁ LA CORRECCIÓN! ---
            // Este evento solo confirma el registro en la BD.
            // El evento 'inicio_maniobra' se encargará de actualizar la UI.
            console.log("PUSH 'nuevo_obstaculo' (registro en BD):", data);
            
            // if (data && data.status_clave) {  <--- LÍNEAS ELIMINADAS
            //     const textoObstaculo = tablaObstaculos[data.status_clave] || "Obstáculo desconocido";
            //     statusObstaculo.textContent = textoObstaculo;
            //     addRealTimeItem(listaObstaculos, textoObstaculo);
            // }
        });
        
        // Evento: 'nueva_secuencia' (de crear_secuencia)
        // Esto resuelve tu Problema 1: se verá la secuencia nueva en la lista
        socket.on('nueva_secuencia', (data) => {
            console.log("PUSH 'nueva_secuencia':", data);
            if (data && data.nombre_secuencia) {
                addRealTimeItem(listaSecuencias, data.nombre_secuencia);
            }
        });

        // Evento: 'inicio_maniobra' (de liberar_obstaculo)
        socket.on('inicio_maniobra', (data) => {
            console.log("PUSH 'inicio_maniobra':", data);
            
            // --- ¡AQUÍ ESTÁ LA CORRECCIÓN! ---
            // 1. Traducimos la clave (ej: 5) al texto (ej: "Retrocede")
            const textoObstaculo = tablaObstaculos[data.obstaculo_clave] || "Obstáculo desconocido";
            
            // 2. Creamos el texto descriptivo
            // const textoManiobra = `Iniciando maniobra: ${textoObstaculo}`; // <--- LÍNEA ELIMINADA
            
            // 3. Actualizamos la UI
            statusObstaculo.textContent = textoObstaculo; // <--- LÍNEA MODIFICADA
            addRealTimeItem(listaObstaculos, textoObstaculo); // <--- LÍNEA MODIFICADA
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








