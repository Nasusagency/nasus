/**
 * Plugin mínimo de WordPress: carga el botón «Contáctanos» del negocio en todas las páginas.
 * Sin ajustes, sin base de datos y sin llamadas desde el servidor de WordPress: solo encola el script.
 */
export function pluginWordpress(base: string, clave: string): string {
  if (!/^[0-9a-f]{24}$/.test(clave)) throw new Error("clave_invalida");
  if (!/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(base.replace(/\/$/, ""))) throw new Error("base_invalida");
  const src = `${base.replace(/\/$/, "")}/api/f/${clave}/boton`;
  return `<?php
/**
 * Plugin Name: Nasus · Contáctanos
 * Description: Botón «Contáctanos»: cada mensaje llega a tu tablero de Nasus Assistant.
 * Version: 1.0.0
 * Author: Nasus
 * Author URI: https://nasus.mx
 * License: GPL-2.0-or-later
 * Requires at least: 6.3
 */

if (!defined('ABSPATH')) {
  exit;
}

add_action('wp_enqueue_scripts', function () {
  wp_enqueue_script('nasus-contacto', '${src}', array(), null, array('in_footer' => true, 'strategy' => 'async'));
});
`;
}
