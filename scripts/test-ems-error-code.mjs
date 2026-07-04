import assert from 'node:assert/strict';



function formatEmsErrorCode(major, minor, detail) {

  return `${major}-${minor}-${detail}`;

}



function parseEmsErrorCodeBytes(bytes, bodyOffset, hasError) {

  if (!hasError) {

    return { major: 0, minor: 0, detail: 0, display: '-' };

  }

  const read = (offset) => bytes[bodyOffset + offset] ?? 0;

  const major = read(41);

  const minor = read(42);

  const detail = read(43);

  return {

    major,

    minor,

    detail,

    display: formatEmsErrorCode(major, minor, detail),

  };

}



assert.equal(formatEmsErrorCode(11, 18, 1), '11-18-1');

assert.equal(formatEmsErrorCode(52, 2, 1), '52-2-1');



const body = 26;

const frame = new Array(body + 50).fill(0);

frame[body + 38] = 0x08;

frame[body + 41] = 0x0b;

frame[body + 42] = 0x12;

frame[body + 43] = 0x01;



assert.equal(parseEmsErrorCodeBytes(frame, body, false).display, '-');

assert.equal(parseEmsErrorCodeBytes(frame, body, true).display, '11-18-1');



frame[body + 41] = 0x34;

frame[body + 42] = 0x02;

frame[body + 43] = 0x01;

frame[body + 44] = 0x00;

assert.equal(parseEmsErrorCodeBytes(frame, body, true).display, '52-2-1');



console.log('EMS error code tests passed.');

