async ({ module, schema, data, schedule, width, height, fps }) => {
  function check(result) {
    if (result && !(result.statusCode >= 200 && result.statusCode < 300)) {
      throw new Error(result.statusMessage || 'The graphic reported a rendering error.');
    }
  }

  function defaults(schema) {
    if (schema?.default !== undefined) return schema.default;
    const fields = Object.entries(schema?.properties || {})
      .map(([name, property]) => [name, defaults(property)])
      .filter(([, value]) => value !== undefined);
    return fields.length || schema?.type === 'object' ? Object.fromEntries(fields) : undefined;
  }

  const Graphic = (await import(module)).default;
  if (typeof Graphic !== 'function' || !(Graphic.prototype instanceof HTMLElement)) {
    throw new Error('The OGraf module must export its Web Component as the default export.');
  }
  customElements.define('cutlane-imported-graphic', Graphic);
  const element = document.createElement('cutlane-imported-graphic');
  const stylesheet = document.createElement('style');
  stylesheet.textContent = 'html,body{margin:0;background:transparent;overflow:hidden}cutlane-imported-graphic{display:block;position:absolute;inset:0}';
  document.head.appendChild(stylesheet);
  document.body.appendChild(element);
  if (!['load','goToTime','setActionsSchedule'].every(name => typeof element[name] === 'function')) {
    throw new Error('The OGraf module must support offline rendering and seeking.');
  }
  check(await element.load({ data: data ?? defaults(schema) ?? {}, renderType: 'non-realtime', renderCharacteristics: {
    resolution: { width, height }, frameRate: fps, accessToPublicInternet: false,
  } }));
  check(await element.setActionsSchedule({ schedule }));
  window.cutlaneGraphicFrame = async (timestamp) => {
    check(await element.goToTime({ timestamp }));
    await document.fonts.ready;
  };
  return true;
}
