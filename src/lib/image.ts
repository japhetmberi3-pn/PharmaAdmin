/*
 * Formats d'image acceptés à l'envoi. Le recadrage (components/ImageCropper)
 * produit ensuite un JPEG de 1200 px au plus, léger pour les connexions mobiles.
 */

export const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];
export const ACCEPT_ATTR = ACCEPTED.join(",");
