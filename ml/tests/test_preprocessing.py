from src.preprocess import normalize


def test_context():
    assert (
        normalize("  Ｔhe  PAYment\n is NOT working!  ")
        == "the payment is not working!"
    )
