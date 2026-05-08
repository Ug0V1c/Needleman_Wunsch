const seq1Input = document.getElementById("seq1");
const seq2Input = document.getElementById("seq2");
const matchInput = document.getElementById("match");
const mismatchInput = document.getElementById("mismatch");
const gapInput = document.getElementById("gap");
const runButton = document.getElementById("runButton");
const matrixWrapper = document.getElementById("matrixWrapper");
const forwardSteps = document.getElementById("forwardSteps");
const tracebackSteps = document.getElementById("tracebackSteps");
const alignmentSummary = document.getElementById("alignmentSummary");
const message = document.getElementById("message");

function sanitizeSequence(value) {
  return value.toUpperCase().replace(/\s+/g, "");
}

function directionLabel(pointer) {
  if (!pointer || pointer.length === 0) {
    return "";
  }

  const map = {
    diag: "D",
    up: "U",
    left: "L",
  };

  return pointer.map((item) => map[item]).join(" ");
}

function scorePair(a, b, matchScore, mismatchScore) {
  return a === b ? matchScore : mismatchScore;
}

function runNeedlemanWunsch(seq1, seq2, matchScore, mismatchScore, gapPenalty) {
  const rows = seq2.length + 1;
  const cols = seq1.length + 1;
  const matrix = Array.from({ length: rows }, () => Array(cols).fill(0));
  const pointers = Array.from({ length: rows }, () => Array.from({ length: cols }, () => []));
  const fillSteps = [];

  for (let col = 1; col < cols; col += 1) {
    matrix[0][col] = matrix[0][col - 1] + gapPenalty;
    pointers[0][col] = ["left"];
    fillSteps.push({
      title: `Initialize top row cell (0, ${col})`,
      body: `Only a gap in Sequence 2 is possible here, so we extend from the left.`,
      math: `${matrix[0][col - 1]} + (${gapPenalty}) = ${matrix[0][col]}`,
    });
  }

  for (let row = 1; row < rows; row += 1) {
    matrix[row][0] = matrix[row - 1][0] + gapPenalty;
    pointers[row][0] = ["up"];
    fillSteps.push({
      title: `Initialize left column cell (${row}, 0)`,
      body: `Only a gap in Sequence 1 is possible here, so we extend from above.`,
      math: `${matrix[row - 1][0]} + (${gapPenalty}) = ${matrix[row][0]}`,
    });
  }

  for (let row = 1; row < rows; row += 1) {
    for (let col = 1; col < cols; col += 1) {
      const char1 = seq1[col - 1];
      const char2 = seq2[row - 1];
      const pairScore = scorePair(char1, char2, matchScore, mismatchScore);
      const diagonal = matrix[row - 1][col - 1] + pairScore;
      const up = matrix[row - 1][col] + gapPenalty;
      const left = matrix[row][col - 1] + gapPenalty;
      const best = Math.max(diagonal, up, left);
      const pointer = [];

      if (diagonal === best) {
        pointer.push("diag");
      }
      if (up === best) {
        pointer.push("up");
      }
      if (left === best) {
        pointer.push("left");
      }

      matrix[row][col] = best;
      pointers[row][col] = pointer;

      fillSteps.push({
        title: `Fill cell (${row}, ${col}) comparing ${char2} with ${char1}`,
        body: `Diagonal means align both letters, up means insert a gap in Sequence 1, and left means insert a gap in Sequence 2.`,
        math: [
          `diag: ${matrix[row - 1][col - 1]} + (${pairScore}) = ${diagonal}`,
          `up: ${matrix[row - 1][col]} + (${gapPenalty}) = ${up}`,
          `left: ${matrix[row][col - 1]} + (${gapPenalty}) = ${left}`,
          `choose max = ${best} via ${pointer.join(", ")}`,
        ].join(" | "),
      });
    }
  }

  const traceSteps = [];
  const tracePath = new Set();
  let row = seq2.length;
  let col = seq1.length;
  let aligned1 = "";
  let aligned2 = "";
  let connector = "";

  while (row > 0 || col > 0) {
    tracePath.add(`${row}-${col}`);
    const choices = pointers[row][col];
    const direction = choices.includes("diag")
      ? "diag"
      : choices.includes("up")
        ? "up"
        : "left";

    if (direction === "diag") {
      const char1 = seq1[col - 1];
      const char2 = seq2[row - 1];
      aligned1 = char1 + aligned1;
      aligned2 = char2 + aligned2;
      connector = (char1 === char2 ? "|" : ".") + connector;
      traceSteps.push({
        title: `Move diagonally from (${row}, ${col}) to (${row - 1}, ${col - 1})`,
        body: `Align ${char1} with ${char2}. This follows the diagonal predecessor.`,
      });
      row -= 1;
      col -= 1;
    } else if (direction === "up") {
      const char2 = seq2[row - 1];
      aligned1 = "-" + aligned1;
      aligned2 = char2 + aligned2;
      connector = " " + connector;
      traceSteps.push({
        title: `Move up from (${row}, ${col}) to (${row - 1}, ${col})`,
        body: `Insert a gap in Sequence 1 and align it with ${char2}.`,
      });
      row -= 1;
    } else {
      const char1 = seq1[col - 1];
      aligned1 = char1 + aligned1;
      aligned2 = "-" + aligned2;
      connector = " " + connector;
      traceSteps.push({
        title: `Move left from (${row}, ${col}) to (${row}, ${col - 1})`,
        body: `Insert a gap in Sequence 2 and align ${char1} with that gap.`,
      });
      col -= 1;
    }
  }

  tracePath.add("0-0");

  return {
    matrix,
    pointers,
    fillSteps,
    traceSteps,
    tracePath,
    aligned1,
    aligned2,
    connector,
    finalScore: matrix[seq2.length][seq1.length],
  };
}

function renderMatrix(seq1, seq2, result) {
  const table = document.createElement("table");
  const thead = document.createElement("thead");
  const headerRow = document.createElement("tr");
  const corner = document.createElement("th");
  corner.textContent = " ";
  headerRow.appendChild(corner);

  const dashHeader = document.createElement("th");
  dashHeader.textContent = "-";
  headerRow.appendChild(dashHeader);

  for (const char of seq1) {
    const th = document.createElement("th");
    th.className = "col-label";
    th.textContent = char;
    headerRow.appendChild(th);
  }

  thead.appendChild(headerRow);
  table.appendChild(thead);

  const tbody = document.createElement("tbody");

  for (let row = 0; row < result.matrix.length; row += 1) {
    const tr = document.createElement("tr");
    const label = document.createElement("th");
    label.className = "row-label";
    label.textContent = row === 0 ? "-" : seq2[row - 1];
    tr.appendChild(label);

    for (let col = 0; col < result.matrix[row].length; col += 1) {
      const td = document.createElement("td");
      const key = `${row}-${col}`;
      if (key === "0-0") {
        td.classList.add("origin-cell");
      }
      if (result.tracePath.has(key)) {
        td.classList.add("trace-cell");
      }

      const score = document.createElement("span");
      score.className = "cell-score";
      score.textContent = result.matrix[row][col];
      td.appendChild(score);

      if (!(row === 0 && col === 0)) {
        const arrow = document.createElement("span");
        arrow.className = "cell-arrow";
        arrow.textContent = directionLabel(result.pointers[row][col]);
        td.appendChild(arrow);
      }

      tr.appendChild(td);
    }

    tbody.appendChild(tr);
  }

  table.appendChild(tbody);
  matrixWrapper.replaceChildren(table);
}

function renderSteps(container, steps, emptyText) {
  if (steps.length === 0) {
    container.innerHTML = `<p>${emptyText}</p>`;
    return;
  }

  const fragment = document.createDocumentFragment();

  steps.forEach((step, index) => {
    const card = document.createElement("article");
    card.className = "step-card";
    card.innerHTML = `
      <h3>Step ${index + 1}: ${step.title}</h3>
      <p>${step.body}</p>
      ${step.math ? `<p class="math">${step.math}</p>` : ""}
    `;
    fragment.appendChild(card);
  });

  container.replaceChildren(fragment);
}

function renderAlignment(result) {
  alignmentSummary.innerHTML = `
    <article class="summary-card">
      <p><strong>Optimal alignment score:</strong> ${result.finalScore}</p>
      <p class="sequence-line">${result.aligned1}</p>
      <p class="sequence-line">${result.connector}</p>
      <p class="sequence-line">${result.aligned2}</p>
    </article>
    <article class="summary-card">
      <p><strong>How to read it</strong></p>
      <p>| marks a match, . marks a mismatch, and spaces mark gap insertions.</p>
    </article>
  `;
}

function render() {
  const seq1 = sanitizeSequence(seq1Input.value);
  const seq2 = sanitizeSequence(seq2Input.value);
  const matchScore = Number(matchInput.value);
  const mismatchScore = Number(mismatchInput.value);
  const gapPenalty = Number(gapInput.value);

  seq1Input.value = seq1;
  seq2Input.value = seq2;

  if (!seq1 || !seq2) {
    message.textContent = "Please enter both sequences.";
    matrixWrapper.innerHTML = "";
    forwardSteps.innerHTML = "";
    tracebackSteps.innerHTML = "";
    alignmentSummary.innerHTML = "";
    return;
  }

  if ([matchScore, mismatchScore, gapPenalty].some(Number.isNaN)) {
    message.textContent = "Scoring values must be valid numbers.";
    return;
  }

  const result = runNeedlemanWunsch(seq1, seq2, matchScore, mismatchScore, gapPenalty);
  renderMatrix(seq1, seq2, result);
  renderSteps(forwardSteps, result.fillSteps, "No forward steps to show.");
  renderSteps(tracebackSteps, result.traceSteps, "No traceback steps to show.");
  renderAlignment(result);
  message.textContent = `Completed alignment for ${seq1.length} x ${seq2.length} characters.`;
}

runButton.addEventListener("click", render);

[seq1Input, seq2Input, matchInput, mismatchInput, gapInput].forEach((input) => {
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      render();
    }
  });
});

render();
