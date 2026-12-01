# Impresoras Epson por puerto COM o puerto virtual USB

Guia para soporte. Aplica a impresoras termicas Epson (serie TM) instaladas en Windows con un puerto serial (`COM1:`, `COM3:`) o con el puerto virtual USB de Epson.

Piatto-Impresora no abre el puerto serial. Imprime con `print-raw.exe` (`OpenPrinterA`, RAW) usando el **nombre de la impresora en Windows**, y el spooler envia los datos al puerto. Por eso toda la configuracion del puerto se hace en Windows.

## 1. Que driver instalar

| Caso | Instalar |
|---|---|
| Impresora por cable USB | Driver de impresora Epson (Advanced Printer Driver o driver de la serie TM). Windows crea un puerto `USB001` o similar. |
| Impresora serial (RS-232) | Driver de impresora Epson y asignarle el puerto `COMx` real. |
| Impresora USB que debe verse como COM | **EPSON TM Virtual Port Driver**. Crea un `COMx` virtual (o `ESDPRT001`/`TMUSB001`) ligado al USB. |

Instale primero el driver de la impresora y luego, si aplica, el Virtual Port Driver. No instale ambos para el mismo equipo sin necesidad.

## 2. Configurar el puerto en Windows

1. Panel de control > Dispositivos e impresoras > clic derecho en la impresora > Propiedades de impresora > pestana **Puertos**.
2. Marque el puerto correcto (`COM3:`, `ESDPRT001`, `USB001`).
3. Para un COM real, en **Configurar puerto** (o en el Administrador de dispositivos > Puertos > Propiedades) iguale con los DIP switches de la impresora:
   - Velocidad (baud): 38400 o 19200 son los valores Epson mas comunes.
   - Bits de datos: 8.
   - Paridad: Ninguna.
   - Bits de parada: 1.
   - Control de flujo: segun DIP switch (normalmente Hardware/DTR-DSR o Ninguno).
4. Imprima la pagina de autodiagnostico de la impresora (mantener FEED al encender) para ver su configuracion real.

Si los valores no coinciden, el trabajo sale del spooler pero la impresora imprime caracteres raros o nada.

## 3. EPSON Status API Monitor

Este monitor puede mantener abierto el puerto y bloquearlo. Si la impresora no imprime o aparece como ocupada:

1. Cierre **EPSON Status API Monitor** (bandeja del sistema o Administrador de tareas).
2. Reintente la impresion.
3. Si funciona, desactive su inicio automatico o su monitoreo del puerto.

## 4. Diagnostico con PowerShell

```powershell
# Impresoras, puerto y estado
Get-Printer | ft Name,PortName,DriverName,PrinterStatus,WorkOffline

# WorkOffline segun WMI (confiable aunque Get-Printer no lo muestre)
Get-CimInstance Win32_Printer | ft Name,PortName,WorkOffline,PrinterStatus

# Puertos COM existentes
[System.IO.Ports.SerialPort]::GetPortNames()

# Parametros actuales del puerto
mode COM3

# Trabajos atascados en la cola
Get-PrintJob -PrinterName "NOMBRE DE LA IMPRESORA"
Get-PrintJob -PrinterName "NOMBRE DE LA IMPRESORA" | Remove-PrintJob   # limpia la cola
```

Prueba directa al puerto serial, sin spooler (solo si el puerto esta libre y los parametros coinciden con la impresora):

```powershell
$p = New-Object System.IO.Ports.SerialPort COM3,38400,None,8,One
$p.Handshake = [System.IO.Ports.Handshake]::None
$p.Open()
$bytes = [System.Text.Encoding]::ASCII.GetBytes("Prueba COM`n`n`n") + [byte[]](0x1D,0x56,0x42,0x00)
$p.Write($bytes, 0, $bytes.Length)
$p.Close()
```

- Si imprime y corta: el cable y los parametros son correctos; el problema esta en el driver o en el puerto asignado en Windows.
- Si da error de acceso denegado: otro programa tiene el puerto (ver seccion 3).
- Si no imprime nada: revise cable, baud y DIP switches.

## 5. Como decide la app si esta "Conectada"

Una impresora se muestra como conectada cuando existe, no esta `WorkOffline` y su estado no es `Offline` ni `Error`. Ademas, si usa un `COMx`, ese puerto debe existir en el equipo. Los puertos USB y virtuales Epson (`ESDPRT`, `TMUSB`, `USB00x`) se consideran conectados si la impresora esta en linea.

## 6. Errores de impresion

- `No se pudo imprimir en <nombre>: tiempo de espera agotado (15 segundos)`: el spooler o el puerto no responde. Revise la cola con `Get-PrintJob`, el cable y que ningun programa tenga el puerto. La cola de impresion de la app continua con el siguiente trabajo.
- `No se pudo imprimir en <nombre>: ...` con otro detalle: error devuelto por Windows al abrir o escribir en la impresora; verifique que el nombre coincida exactamente con el de `Get-Printer`.
